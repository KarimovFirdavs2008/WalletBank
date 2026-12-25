using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace WalletApi.Models;

public class Transaction
{
    public int Id { get; set; }

    // К какому кошельку относится операция
    public int WalletId { get; set; }

    [JsonIgnore]
    public Wallet? Wallet { get; set; }

    // Deposit или Withdraw
    [Required]
    [MaxLength(20)]
    public string Type { get; set; } = string.Empty;

    // Сумма операции
    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }

    // Баланс до операции
    [Column(TypeName = "decimal(18,2)")]
    public decimal BalanceBefore { get; set; }

    // Баланс после операции
    [Column(TypeName = "decimal(18,2)")]
    public decimal BalanceAfter { get; set; }
    
    [MaxLength(20)]
    public string? SenderPhoneNumber { get; set; }

    [MaxLength(20)]
    public string? RecipientPhoneNumber { get; set; }
    
    [MaxLength(4)]
    public string? CardLastFourDigits { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
}