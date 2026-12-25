using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace WalletApi.Models;

public class User
{
    public int Id { get; set; }

    [Required]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [JsonIgnore]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Role { get; set; } = "User";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Один пользователь имеет один кошелёк
    [JsonIgnore]
    public Wallet? Wallet { get; set; }
    
    [JsonIgnore]
    public ICollection<UserPermission> UserPermissions { get; set; }
        = new List<UserPermission>();
}