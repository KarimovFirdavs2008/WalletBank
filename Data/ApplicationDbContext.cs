
using Microsoft.EntityFrameworkCore;
using WalletApi.Models;

namespace WalletApi.Data;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Wallet> Wallets => Set<Wallet>();

    public DbSet<User> Users => Set<User>();

    public DbSet<Transaction> Transactions => Set<Transaction>();

    public DbSet<Permission> Permissions => Set<Permission>();

    public DbSet<UserPermission> UserPermissions => Set<UserPermission>();
    
    public DbSet<BankCard> BankCards => Set<BankCard>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        
        // Связь банковской карты с пользователем
        modelBuilder.Entity<BankCard>()
            .HasOne(c => c.User)
            .WithMany()
            .HasForeignKey(c => c.UserId)
            .OnDelete(DeleteBehavior.Restrict);

// Индекс для быстрого поиска карт пользователя
        modelBuilder.Entity<BankCard>()
            .HasIndex(c => c.UserId);

// Длина последних четырёх цифр карты
        modelBuilder.Entity<BankCard>()
            .Property(c => c.LastFourDigits)
            .HasMaxLength(4);

        // Уникальный Email пользователя
        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        // Один пользователь имеет один кошелёк
        modelBuilder.Entity<Wallet>()
            .HasOne(w => w.User)
            .WithOne(u => u.Wallet)
            .HasForeignKey<Wallet>(w => w.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        // Один кошелёк имеет много транзакций
        modelBuilder.Entity<Transaction>()
            .HasOne(t => t.Wallet)
            .WithMany(w => w.Transactions)
            .HasForeignKey(t => t.WalletId)
            .OnDelete(DeleteBehavior.Restrict);

        // Уникальный код разрешения
        modelBuilder.Entity<Permission>()
            .HasIndex(p => p.Code)
            .IsUnique();

        // Составной первичный ключ
        // Один пользователь не может получить одно разрешение дважды
        modelBuilder.Entity<UserPermission>()
            .HasKey(up => new { up.UserId, up.PermissionId });

        // Связь UserPermission и User
        modelBuilder.Entity<UserPermission>()
            .HasOne(up => up.User)
            .WithMany(u => u.UserPermissions)
            .HasForeignKey(up => up.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Связь UserPermission и Permission
        modelBuilder.Entity<UserPermission>()
            .HasOne(up => up.Permission)
            .WithMany(p => p.UserPermissions)
            .HasForeignKey(up => up.PermissionId)
            .OnDelete(DeleteBehavior.Restrict);

        // Начальный список разрешений
        modelBuilder.Entity<Permission>().HasData(
            new Permission
            {
                Id = 1,
                Code = "Wallet.ViewAll",
                Description = "Просмотр всех кошельков"
            },
            new Permission
            {
                Id = 2,
                Code = "Wallet.ViewTransactions",
                Description = "Просмотр истории операций"
            },
            new Permission
            {
                Id = 3,
                Code = "Wallet.Edit",
                Description = "Изменение данных кошелька"
            },
            new Permission
            {
                Id = 4,
                Code = "Wallet.Verify",
                Description = "Подтверждение идентификации"
            },
            new Permission
            {
                Id = 5,
                Code = "Wallet.Deposit",
                Description = "Пополнение кошельков"
            },
            new Permission
            {
                Id = 6,
                Code = "Wallet.Withdraw",
                Description = "Снятие денег с кошельков"
            },
            new Permission
            {
                Id = 7,
                Code = "User.ViewAll",
                Description = "Просмотр всех пользователей"
            },
            new Permission
            {
                Id = 8,
                Code = "User.ManagePermissions",
                Description = "Управление разрешениями пользователей"
            }
        );
    }
}
