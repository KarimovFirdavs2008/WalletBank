using System.ComponentModel.DataAnnotations;

namespace WalletApi.DTOs;

public class ChangeWalletLimitDto : IValidatableObject
{
    [Required]
    public decimal Limit { get; set; }

    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (Limit <= 0)
        {
            yield return new ValidationResult(
                "Лимит должен быть больше нуля.",
                new[] { nameof(Limit) });
        }

        if (Limit > 1000000000m)
        {
            yield return new ValidationResult(
                "Лимит слишком большой.",
                new[] { nameof(Limit) });
        }
    }
}