using System.Text.Json.Serialization;

namespace WalletApi.Models;

public class UserPermission
{
    public int UserId { get; set; }

    public int PermissionId { get; set; }

    [JsonIgnore]
    public User? User { get; set; }

    [JsonIgnore]
    public Permission? Permission { get; set; }
}