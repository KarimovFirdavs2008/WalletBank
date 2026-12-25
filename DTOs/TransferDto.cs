using System.ComponentModel.DataAnnotations;

namespace WalletApi.DTOs;

public class TransferDto
{
    [Required]
    [MaxLength(30)]
    public string RecipientPhoneNumber { get; set; } = string.Empty;

    [Range(0.01, 1000000)]
    public decimal Amount { get; set; }
}