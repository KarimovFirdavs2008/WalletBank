using WalletApi.DTOs;
using WalletApi.Models;

namespace WalletApi.Services;

public interface IBankCardService
{
    Task<List<BankCard>> GetMyCardsAsync(int userId);

    Task<BankCard> CreateAsync(CreateCardDto dto, int userId);

    Task<BankCard> GetCardAsync(int cardId, int userId);

    Task<(BankCard Card, Wallet Wallet)> DepositToWalletAsync(
        int cardId,
        int userId,
        decimal amount);

    Task<(BankCard Card, Wallet Wallet)> WithdrawFromWalletAsync(
        int cardId,
        int userId,
        decimal amount);
}