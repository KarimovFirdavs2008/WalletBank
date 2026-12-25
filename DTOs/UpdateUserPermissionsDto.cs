using System.ComponentModel.DataAnnotations;

namespace WalletApi.DTOs;

public class UpdateUserPermissionsDto
{
    [Required]
    public List<int> PermissionIds { get; set; } = new();
}