using System.ComponentModel.DataAnnotations;

namespace WalletApi.DTOs;

public class CreateCardDto
{
    [Required]
    [MaxLength(150)]
    public string CardholderName { get; set; } = string.Empty;

    [Required]
    [RegularExpression(@"^\d{16}$",
        ErrorMessage = "Номер карты должен содержать 16 цифр.")]
    public string CardNumber { get; set; } = string.Empty;

    [Range(1, 12)]
    public int ExpiryMonth { get; set; }

    [Range(2026, 2100)]
    public int ExpiryYear { get; set; }
}