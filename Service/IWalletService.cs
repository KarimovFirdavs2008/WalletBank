using WalletApi.DTOs;
using WalletApi.Models;

namespace WalletApi.Services;

public interface IWalletService
{
    Task<List<Wallet>> GetAllAsync();

    Task<Wallet?> GetByIdAsync(int id);

    Task<Wallet?> GetMyAsync(int userId);

    Task<Wallet> CreateAsync(CreateWalletDto dto, int userId);

    Task<Wallet> UpdateAsync(
        int id,
        UpdateWalletDto dto,
        int userId,
        bool isAdmin);

    Task<Wallet> DepositAsync(
        int id,
        decimal amount,
        int userId,
        bool isAdmin);

    Task<Wallet> WithdrawAsync(
        int id,
        decimal amount,
        int userId,
        bool isAdmin);

    Task<Wallet> VerifyIdentityAsync(
        int id,
        int userId,
        bool isAdmin);
    
    Task<List<Transaction>> GetTransactionsAsync(
        int walletId,
        int userId,
        bool isAdmin
    );
    
    Task<Wallet?> GetRecipientByPhoneNumberAsync(string phoneNumber);

    Task<(Wallet Sender, Wallet Recipient)> TransferAsync(
        string recipientPhoneNumber,
        decimal amount,
        int userId);
    
    Task<Wallet> ChangeLimitAsync(int id, decimal newLimit);
}