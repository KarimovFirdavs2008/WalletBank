using Microsoft.EntityFrameworkCore;
using WalletApi.Data;
using WalletApi.Models;

namespace WalletApi.Repositories;

public class WalletRepository : IWalletRepository
{
    private readonly ApplicationDbContext _context;

    public WalletRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    // Получить все кошельки
    public async Task<List<Wallet>> GetAllAsync()
    {
        return await _context.Wallets
            .AsNoTracking()
            .Include(w => w.User)
            .OrderBy(w => w.Id)
            .ToListAsync();
        
    }

    // Получить кошелёк по ID
    public async Task<Wallet?> GetByIdAsync(int id)
    {
        return await _context.Wallets
            .Include(w => w.User)
            .FirstOrDefaultAsync(w => w.Id == id);
    }

    // Создать кошелёк
    public async Task AddAsync(Wallet wallet)
    {
        await _context.Wallets.AddAsync(wallet);
        await _context.SaveChangesAsync();
    }

    // Обновить кошелёк
    public async Task UpdateAsync(Wallet wallet)
    {
        await _context.SaveChangesAsync();
    }

    // Получить кошелёк по ID пользователя
    public async Task<Wallet?> GetByUserIdAsync(int userId)
    {
        return await _context.Wallets
            .Include(w => w.User)
            .FirstOrDefaultAsync(w => w.UserId == userId);
    }
    
    public async Task UpdateWithTransactionAsync(
        Wallet wallet,
        Transaction transaction)
    {
        await using var dbTransaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            _context.Wallets.Update(wallet);
            await _context.Transactions.AddAsync(transaction);

            await _context.SaveChangesAsync();

            await dbTransaction.CommitAsync();
        }
        catch
        {
            await dbTransaction.RollbackAsync();
            throw;
        }
    }
    
    // Получить историю транзакций кошелька
    public async Task<List<Transaction>> GetTransactionsAsync(int walletId)
    {
        return await _context.Transactions
            .AsNoTracking()
            .Where(t => t.WalletId == walletId)
            .OrderByDescending(t => t.CreatedAt)
            .ThenByDescending(t => t.Id)
            .ToListAsync();
    }
    
public async Task<(Wallet Sender, Wallet Recipient)>
    TransferWithTransactionsAsync(
        int senderUserId,
        string recipientPhoneNumber,
        Func<Wallet, Wallet,
            (Transaction SenderTransaction, Transaction RecipientTransaction)>
            createTransactions)
{
    var senderId = await _context.Wallets
        .AsNoTracking()
        .Where(w => w.UserId == senderUserId)
        .Select(w => (int?)w.Id)
        .FirstOrDefaultAsync();

    if (senderId == null)
        throw new InvalidOperationException("У вас нет кошелька.");

    var recipientId = await _context.Wallets
        .AsNoTracking()
        .Where(w => w.PhoneNumber == recipientPhoneNumber)
        .Select(w => (int?)w.Id)
        .FirstOrDefaultAsync();

    if (recipientId == null)
        throw new KeyNotFoundException("Получатель с таким номером телефона не найден.");

    if (senderId == recipientId)
        throw new InvalidOperationException(
            "Нельзя переводить деньги самому себе.");

    await using var dbTransaction =
        await _context.Database.BeginTransactionAsync();

    try
    {
        var wallets = await _context.Wallets
            .FromSqlInterpolated($"""
                SELECT *
                FROM Wallets
                WHERE Id IN ({senderId.Value}, {recipientId.Value})
                ORDER BY Id
                FOR UPDATE
                """)
            .ToListAsync();

        var sender = wallets.FirstOrDefault(w =>
            w.Id == senderId.Value &&
            w.UserId == senderUserId);

        var recipient = wallets.FirstOrDefault(w =>
            w.Id == recipientId.Value &&
            w.PhoneNumber == recipientPhoneNumber);

        if (sender == null || recipient == null)
            throw new InvalidOperationException(
                "Не удалось загрузить кошельки для перевода.");

        var transactions = createTransactions(sender, recipient);

        await _context.Transactions.AddRangeAsync(
            transactions.SenderTransaction,
            transactions.RecipientTransaction);

        await _context.SaveChangesAsync();

        await dbTransaction.CommitAsync();

        return (sender, recipient);
    }
    catch
    {
        await dbTransaction.RollbackAsync();
        throw;
    }
}

    public async Task<Wallet?> GetByPhoneNumberAsync(string phoneNumber)
    {
        return await _context.Wallets
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.PhoneNumber == phoneNumber);
    }
}