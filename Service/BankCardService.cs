using WalletApi.DTOs;
using WalletApi.Models;
using WalletApi.Repositories;

namespace WalletApi.Services;

public class BankCardService : IBankCardService
{
    private readonly IBankCardRepository _repository;

    public BankCardService(IBankCardRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<BankCard>> GetMyCardsAsync(int userId)
    {
        return await _repository.GetByUserIdAsync(userId);
    }

    public async Task<BankCard> GetCardAsync(int cardId, int userId)
    {
        var card = await _repository.GetByIdAsync(cardId, userId);

        if (card == null)
            throw new InvalidOperationException("Карта не найдена.");

        return card;
    }

    public async Task<BankCard> CreateAsync(CreateCardDto dto, int userId)
    {
        if (dto.ExpiryMonth < 1 || dto.ExpiryMonth > 12)
            throw new InvalidOperationException("Некорректный месяц окончания карты.");

        var currentDate = DateTime.UtcNow;

        if (dto.ExpiryYear < currentDate.Year ||
            (dto.ExpiryYear == currentDate.Year &&
             dto.ExpiryMonth < currentDate.Month))
        {
            throw new InvalidOperationException("Срок действия карты истёк.");
        }

        if (string.IsNullOrWhiteSpace(dto.CardNumber) ||
            dto.CardNumber.Length != 16 ||
            !dto.CardNumber.All(char.IsDigit))
        {
            throw new InvalidOperationException("Номер карты должен содержать 16 цифр.");
        }

        var card = new BankCard
        {
            UserId = userId,
            CardholderName = dto.CardholderName.Trim(),
            LastFourDigits = dto.CardNumber[^4..],
            ExpiryMonth = dto.ExpiryMonth,
            ExpiryYear = dto.ExpiryYear,

            // Демонстрационный баланс
            Balance = 10000m,

            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        await _repository.AddAsync(card);

        return card;
    }
    
    public async Task<(BankCard Card, Wallet Wallet)> DepositToWalletAsync(
        int cardId,
        int userId,
        decimal amount)
    {
        if (amount <= 0 || amount > 1000000m)
            throw new InvalidOperationException(
                "Сумма должна быть от 0,01 до 1 000 000.");

        return await _repository.DepositToWalletAsync(
            cardId,
            userId,
            amount);
    }

    public async Task<(BankCard Card, Wallet Wallet)> WithdrawFromWalletAsync(
        int cardId,
        int userId,
        decimal amount)
    {
        if (amount <= 0 || amount > 1000000m)
            throw new InvalidOperationException(
                "Сумма должна быть от 0,01 до 1 000 000.");

        return await _repository.WithdrawFromWalletAsync(
            cardId,
            userId,
            amount);
    }

}