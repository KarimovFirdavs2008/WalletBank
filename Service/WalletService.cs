using System.Security.Cryptography;
using WalletApi.DTOs;
using WalletApi.Models;
using WalletApi.Repositories;

namespace WalletApi.Services;

public class WalletService : IWalletService
{
    private readonly IWalletRepository _repository;

    public WalletService(IWalletRepository repository)
    {
        _repository = repository;
    }

    // Получить все кошельки (для Admin)
    public async Task<List<Wallet>> GetAllAsync()
    {
        return await _repository.GetAllAsync();
    }

    // Получить кошелёк по ID (для Admin)
    public async Task<Wallet?> GetByIdAsync(int id)
    {
        return await _repository.GetByIdAsync(id);
    }

    // Получить собственный кошелёк
    public async Task<Wallet?> GetMyAsync(int userId)
    {
        return await _repository.GetByUserIdAsync(userId);
    }

    // Создать кошелёк
    public async Task<Wallet> CreateAsync(
        CreateWalletDto dto,
        int userId)
    {
       
        var existingWallet =
            await _repository.GetByUserIdAsync(userId);

        if (existingWallet != null)
            throw new InvalidOperationException(
                "У пользователя уже есть кошелёк.");

        var wallet = new Wallet
        {
            UserId = userId,
            FullName = dto.FullName.Trim(),
            PhoneNumber = NormalizePhoneNumber(dto.PhoneNumber),
            AccountNumber = GenerateAccountNumber(),
            IsIdentified = false,
            Limit = 1000m,
            Status = "Active",
            Amount = 0,
            CreatedAt = DateTime.UtcNow
        };

        await _repository.AddAsync(wallet);

        return wallet;
    }

    // Генерация 16 цифр
    private static string GenerateAccountNumber()
    {
        return RandomNumberGenerator.GetInt32(10000000, 100000000)
                   .ToString()
               + RandomNumberGenerator.GetInt32(10000000, 100000000)
                   .ToString();
    }

    // Проверка владельца кошелька
    private async Task<Wallet> GetWalletForUserAsync(
        int id,
        int userId,
        bool isAdmin)
    {
        var wallet = await _repository.GetByIdAsync(id);

        if (wallet == null)
            throw new KeyNotFoundException(
                "Кошелёк не найден.");

        if (!isAdmin && wallet.UserId != userId)
            throw new UnauthorizedAccessException(
                "У вас нет доступа к этому кошельку.");

        return wallet;
    }

    // Обновить данные кошелька
    public async Task<Wallet> UpdateAsync(
        int id,
        UpdateWalletDto dto,
        int userId,
        bool isAdmin)
    {
        var wallet = await GetWalletForUserAsync(
            id, userId, isAdmin);

        if (wallet.Status == "Closed")
            throw new InvalidOperationException(
                "Закрытый кошелёк нельзя редактировать.");

        wallet.FullName = dto.FullName.Trim();
        wallet.PhoneNumber = NormalizePhoneNumber(dto.PhoneNumber);

        await _repository.UpdateAsync(wallet);

        return wallet;
    }

    // Пополнить баланс
    public async Task<Wallet> DepositAsync(
        int id,
        decimal amount,
        int userId,
        bool isAdmin)
    {
        var wallet = await GetWalletForUserAsync(
            id, userId, isAdmin);

        if (amount <= 0)
            throw new InvalidOperationException(
                "Сумма пополнения должна быть больше нуля.");
        

        if (wallet.Amount + amount > wallet.Limit)
            throw new InvalidOperationException(
                "Превышен лимит кошелька.");

        var balanceBefore = wallet.Amount;

        wallet.Amount += amount;

        var transaction = new Transaction
        {
            WalletId = wallet.Id,
            Type = "Deposit",
            Amount = amount,
            BalanceBefore = balanceBefore,
            BalanceAfter = wallet.Amount,
            CreatedAt = DateTime.UtcNow
        };

        await _repository.UpdateWithTransactionAsync(
            wallet,
            transaction);

        return wallet;
    }

    // Снять деньги
    public async Task<Wallet> WithdrawAsync(
        int id,
        decimal amount,
        int userId,
        bool isAdmin)
    {
        var wallet = await GetWalletForUserAsync(
            id, userId, isAdmin);

        if (amount <= 0)
            throw new InvalidOperationException(
                "Сумма снятия должна быть больше нуля.");

        if (!wallet.IsIdentified || wallet.Status != "Active")
            throw new InvalidOperationException(
                "Кошелёк не идентифицирован или не активен.");

        if (amount > wallet.Amount)
            throw new InvalidOperationException(
                "Недостаточно средств на кошельке.");

        var balanceBefore = wallet.Amount;

        wallet.Amount -= amount;

        var transaction = new Transaction
        {
            WalletId = wallet.Id,
            Type = "Withdraw",
            Amount = amount,
            BalanceBefore = balanceBefore,
            BalanceAfter = wallet.Amount,
            CreatedAt = DateTime.UtcNow
        };

        await _repository.UpdateWithTransactionAsync(
            wallet,
            transaction);

        return wallet;
    }

    // Подтвердить идентификацию
    public async Task<Wallet> VerifyIdentityAsync(
        int id,
        int userId,
        bool isAdmin)
    {
        var wallet = await GetWalletForUserAsync(
            id, userId, isAdmin);

        if (wallet.Status == "Blocked" ||
            wallet.Status == "Closed")
        {
            throw new InvalidOperationException(
                "Нельзя активировать заблокированный или закрытый кошелёк.");
        }

        wallet.IsIdentified = true;
        wallet.Status = "Active";
        wallet.Limit = 5000m;

        await _repository.UpdateAsync(wallet);

        return wallet;
    }
    // Получить историю транзакций
    public async Task<List<Transaction>> GetTransactionsAsync(
        int walletId,
        int userId,
        bool isAdmin)
    {
        // Проверяем существование кошелька и права доступа
        await GetWalletForUserAsync(walletId, userId, isAdmin);

        // Получаем историю операций
        return await _repository.GetTransactionsAsync(walletId);
    }
    
    
    public async Task<Wallet> ChangeLimitAsync(
        int id,
        decimal newLimit)
    {
        var wallet = await _repository.GetByIdAsync(id);

        if (wallet == null)
            throw new KeyNotFoundException(
                "Кошелёк не найден.");

        if (newLimit <= 0)
            throw new InvalidOperationException(
                "Лимит должен быть больше нуля.");

        if (newLimit < wallet.Amount)
            throw new InvalidOperationException(
                "Новый лимит не может быть меньше текущего баланса.");

        wallet.Limit = newLimit;

        await _repository.UpdateAsync(wallet);

        return wallet;
    }
    
    
public async Task<(Wallet Sender, Wallet Recipient)> TransferAsync(
    string recipientPhoneNumber,
    decimal amount,
    int userId)
{
    if (amount <= 0)
        throw new InvalidOperationException(
            "Сумма перевода должна быть больше нуля.");

    recipientPhoneNumber =
        NormalizePhoneNumber(recipientPhoneNumber);

    return await _repository.TransferWithTransactionsAsync(
        userId,
        recipientPhoneNumber,
        (sender, recipient) =>
        {
            if (sender.Id == recipient.Id)
                throw new InvalidOperationException(
                    "Нельзя переводить деньги самому себе.");

            // Отправитель обязательно должен пройти идентификацию.
            if (!sender.IsIdentified || sender.Status != "Active")
                throw new InvalidOperationException(
                    "Для перевода денег необходимо пройти идентификацию.");

            // Получатель должен иметь активный кошелёк.
            // Его идентификация для получения денег не обязательна.
            if (recipient.Status != "Active")
                throw new InvalidOperationException(
                    "Кошелёк получателя не активен.");

            if (sender.Amount < amount)
                throw new InvalidOperationException(
                    "Недостаточно средств для перевода.");

            if (recipient.Amount + amount > recipient.Limit)
                throw new InvalidOperationException(
                    "Перевод превышает лимит кошелька получателя.");

            var senderBalanceBefore = sender.Amount;
            var recipientBalanceBefore = recipient.Amount;

            sender.Amount -= amount;
            recipient.Amount += amount;

            var now = DateTime.UtcNow;

            var senderTransaction = new Transaction
            {
                WalletId = sender.Id,
                Type = "TransferOut",
                Amount = amount,
                BalanceBefore = senderBalanceBefore,
                BalanceAfter = sender.Amount,
                CreatedAt = now,
                SenderPhoneNumber = sender.PhoneNumber,
                RecipientPhoneNumber = recipient.PhoneNumber
            };

            var recipientTransaction = new Transaction
            {
                WalletId = recipient.Id,
                Type = "TransferIn",
                Amount = amount,
                BalanceBefore = recipientBalanceBefore,
                BalanceAfter = recipient.Amount,
                CreatedAt = now,
                SenderPhoneNumber = sender.PhoneNumber,
                RecipientPhoneNumber = recipient.PhoneNumber
            };

            return (senderTransaction, recipientTransaction);
        });
}

    
    private static string NormalizePhoneNumber(string phoneNumber)
    {
        if (string.IsNullOrWhiteSpace(phoneNumber))
            throw new InvalidOperationException(
                "Укажите номер телефона.");

        var normalized = new string(
            phoneNumber.Where(char.IsDigit).ToArray());

        if (normalized.Length < 7 || normalized.Length > 15)
            throw new InvalidOperationException(
                "Некорректный номер телефона.");

        return normalized;
    }   
    public async Task<Wallet?> GetRecipientByPhoneNumberAsync(
        string phoneNumber)
    {
        var normalizedPhone = NormalizePhoneNumber(phoneNumber);

        return await _repository.GetByPhoneNumberAsync(normalizedPhone);
    }
}