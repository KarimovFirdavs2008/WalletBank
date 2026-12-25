using WalletApi.Models;

namespace WalletApi.Repositories;

public interface IBankCardRepository
{
    Task<List<BankCard>> GetByUserIdAsync(int userId);

    Task<BankCard?> GetByIdAsync(int cardId, int userId);

    Task AddAsync(BankCard card);

    Task UpdateAsync(BankCard card);

    Task<(BankCard Card, Wallet Wallet)> DepositToWalletAsync(
        int cardId,
        int userId,
        decimal amount);

    Task<(BankCard Card, Wallet Wallet)> WithdrawFromWalletAsync(
        int cardId,
        int userId,
        decimal amount);
}