using System.ComponentModel.DataAnnotations;

namespace WalletApi.DTOs;

public class CardOperationDto : IValidatableObject
{
    public decimal Amount { get; set; }

    public IEnumerable<ValidationResult> Validate(
        ValidationContext validationContext)
    {
        if (Amount < 0.01m || Amount > 1000000m)
        {
            yield return new ValidationResult(
                "Сумма должна быть от 0,01 до 1 000 000.",
                new[] { nameof(Amount) });
        }
    }
}