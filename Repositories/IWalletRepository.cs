using WalletApi.Models;

namespace WalletApi.Repositories;

public interface IWalletRepository
{
    Task<List<Wallet>> GetAllAsync();

    Task<Wallet?> GetByIdAsync(int id);

    Task AddAsync(Wallet wallet);

    Task UpdateAsync(Wallet wallet);

    Task<Wallet?> GetByUserIdAsync(int userId);

    Task<Wallet?> GetByPhoneNumberAsync(string phoneNumber);

    Task UpdateWithTransactionAsync(
        Wallet wallet,
        Transaction transaction);

    Task<List<Transaction>> GetTransactionsAsync(int walletId);

    Task<(Wallet Sender, Wallet Recipient)> TransferWithTransactionsAsync(
        int senderUserId,
        string recipientPhoneNumber,
        Func<Wallet, Wallet,
                (Transaction SenderTransaction, Transaction RecipientTransaction)>
            createTransactions);
}