using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace WalletApi.Models;

public class Permission
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Code { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string Description { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<UserPermission> UserPermissions { get; set; }
        = new List<UserPermission>();
}