
using Microsoft.EntityFrameworkCore;
using WalletApi.Data;
using WalletApi.Models;

namespace WalletApi.Repositories;

public class BankCardRepository : IBankCardRepository
{
    private readonly ApplicationDbContext _context;

    public BankCardRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<BankCard>> GetByUserIdAsync(int userId)
    {
        return await _context.BankCards
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
    }

    public async Task<BankCard?> GetByIdAsync(int cardId, int userId)
    {
        return await _context.BankCards
            .FirstOrDefaultAsync(c =>
                c.Id == cardId &&
                c.UserId == userId);
    }

    public async Task AddAsync(BankCard card)
    {
        await _context.BankCards.AddAsync(card);
        await _context.SaveChangesAsync();
    }

    public async Task UpdateAsync(BankCard card)
    {
        _context.BankCards.Update(card);
        await _context.SaveChangesAsync();
    }

    // Пополнение кошелька с карты
    public async Task<(BankCard Card, Wallet Wallet)> DepositToWalletAsync(
        int cardId,
        int userId,
        decimal amount)
    {
        await using var dbTransaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            // Блокируем карту
            var card = await _context.BankCards
                .FromSqlInterpolated($"""
                    SELECT *
                    FROM BankCards
                    WHERE Id = {cardId}
                      AND UserId = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync();

            if (card == null)
                throw new KeyNotFoundException("Карта не найдена.");

            // Блокируем кошелёк этого пользователя
            var wallet = await _context.Wallets
                .FromSqlInterpolated($"""
                    SELECT *
                    FROM Wallets
                    WHERE UserId = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync();

            if (wallet == null)
                throw new InvalidOperationException(
                    "У вас нет кошелька.");

            if (!card.IsActive)
                throw new InvalidOperationException(
                    "Банковская карта не активна.");

            if (amount <= 0)
                throw new InvalidOperationException(
                    "Сумма должна быть больше нуля.");

            if (card.Balance < amount)
                throw new InvalidOperationException(
                    "Недостаточно средств на банковской карте.");

            if (wallet.Amount + amount > wallet.Limit)
                throw new InvalidOperationException(
                    "Превышен лимит кошелька.");

            var balanceBefore = wallet.Amount;

            // Изменяем оба баланса
            card.Balance -= amount;
            wallet.Amount += amount;

            // Сохраняем операцию в истории кошелька
            var transaction = new Transaction
            {
                WalletId = wallet.Id,
                Type = "CardDeposit",
                Amount = amount,
                BalanceBefore = balanceBefore,
                BalanceAfter = wallet.Amount,

                SenderPhoneNumber = $"Карта **** {card.LastFourDigits}",
                RecipientPhoneNumber = "Кошелёк WalletBank",
                CardLastFourDigits = card.LastFourDigits,

                CreatedAt = DateTime.UtcNow
            };
            
            await _context.Transactions.AddAsync(transaction);

            await _context.SaveChangesAsync();
            await dbTransaction.CommitAsync();

            return (card, wallet);
        }
        catch
        {
            await dbTransaction.RollbackAsync();
            throw;
        }
    }

    // Вывод денег из кошелька на карту
    public async Task<(BankCard Card, Wallet Wallet)> WithdrawFromWalletAsync(
        int cardId,
        int userId,
        decimal amount)
    {
        await using var dbTransaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            // Блокируем карту
            var card = await _context.BankCards
                .FromSqlInterpolated($"""
                    SELECT *
                    FROM BankCards
                    WHERE Id = {cardId}
                      AND UserId = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync();

            if (card == null)
                throw new KeyNotFoundException("Карта не найдена.");

            // Блокируем кошелёк
            var wallet = await _context.Wallets
                .FromSqlInterpolated($"""
                    SELECT *
                    FROM Wallets
                    WHERE UserId = {userId}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync();

            if (wallet == null)
                throw new InvalidOperationException(
                    "У вас нет кошелька.");

            if (!card.IsActive)
                throw new InvalidOperationException(
                    "Банковская карта не активна.");

            if (amount <= 0)
                throw new InvalidOperationException(
                    "Сумма должна быть больше нуля.");

            if (!wallet.IsIdentified || wallet.Status != "Active")
                throw new InvalidOperationException(
                    "Для вывода денег необходимо пройти идентификацию.");

            if (wallet.Amount < amount)
                throw new InvalidOperationException(
                    "Недостаточно средств на кошельке.");

            var balanceBefore = wallet.Amount;

            // Изменяем оба баланса
            wallet.Amount -= amount;
            card.Balance += amount;

            // Сохраняем операцию в истории кошелька
            var transaction = new Transaction
            {
                WalletId = wallet.Id,
                Type = "CardWithdraw",
                Amount = amount,
                BalanceBefore = balanceBefore,
                BalanceAfter = wallet.Amount,

                SenderPhoneNumber = "Кошелёк WalletBank",
                RecipientPhoneNumber = $"Карта **** {card.LastFourDigits}",
                CardLastFourDigits = card.LastFourDigits,

                CreatedAt = DateTime.UtcNow
            };

            await _context.Transactions.AddAsync(transaction);

            await _context.SaveChangesAsync();
            await dbTransaction.CommitAsync();

            return (card, wallet);
        }
        catch
        {
            await dbTransaction.RollbackAsync();
            throw;
        }
    }
}
