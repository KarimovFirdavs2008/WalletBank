
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WalletApi.Data;
using WalletApi.DTOs;

namespace WalletApi.Controllers;

[Authorize(Roles = "SuperAdmin")]
[ApiController]
[Route("api/[controller]")]
public class PermissionsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public PermissionsController(ApplicationDbContext context)
    {
        _context = context;
    }

    // GET /api/Permissions
    // Получить все доступные разрешения
    [HttpGet]
    public async Task<IActionResult> GetAllPermissions()
    {
        var permissions = await _context.Permissions
            .AsNoTracking()
            .OrderBy(p => p.Id)
            .Select(p => new
            {
                p.Id,
                p.Code,
                p.Description
            })
            .ToListAsync();

        return Ok(permissions);
    }

    // GET /api/Permissions/users
    // Получить всех пользователей
    [HttpGet("users")]
    public async Task<IActionResult> GetAllUsers()
    {
        var users = await _context.Users
            .AsNoTracking()
            .OrderBy(u => u.Id)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.Role,
                u.CreatedAt
            })
            .ToListAsync();

        return Ok(users);
    }

    // GET /api/Permissions/users/{id}
    // Получить разрешения конкретного пользователя
    [HttpGet("users/{id:int}")]
    public async Task<IActionResult> GetUserPermissions(int id)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.Role
            })
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return NotFound(new
            {
                message = "Пользователь не найден."
            });
        }

        var permissions = await _context.UserPermissions
            .AsNoTracking()
            .Where(up => up.UserId == id)
            .Select(up => new
            {
                up.PermissionId,
                Code = up.Permission!.Code,
                Description = up.Permission.Description
            })
            .ToListAsync();

        return Ok(new
        {
            User = user,
            Permissions = permissions
        });
    }

    // PUT /api/Permissions/users/{id}
    // Полностью обновить разрешения пользователя
    [HttpPut("users/{id:int}")]
    public async Task<IActionResult> UpdateUserPermissions(
        int id,
        [FromBody] UpdateUserPermissionsDto dto)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Id == id);

        if (user == null)
        {
            return NotFound(new
            {
                message = "Пользователь не найден."
            });
        }

        // Не выдаём дополнительные права SuperAdmin:
        // у него и так полный доступ.
        if (user.Role == "SuperAdmin")
        {
            return BadRequest(new
            {
                message = "Нельзя изменять разрешения SuperAdmin."
            });
        }

        // Убираем повторяющиеся ID
        var permissionIds = dto.PermissionIds
            .Distinct()
            .ToList();

        // Проверяем, существуют ли все указанные разрешения
        var existingIds = await _context.Permissions
            .Where(p => permissionIds.Contains(p.Id))
            .Select(p => p.Id)
            .ToListAsync();

        if (existingIds.Count != permissionIds.Count)
        {
            return BadRequest(new
            {
                message = "Одно или несколько разрешений не существуют."
            });
        }

        // Удаляем старые разрешения
        var oldPermissions = await _context.UserPermissions
            .Where(up => up.UserId == id)
            .ToListAsync();

        _context.UserPermissions.RemoveRange(oldPermissions);

        // Добавляем новые разрешения
        foreach (var permissionId in permissionIds)
        {
            _context.UserPermissions.Add(new Models.UserPermission
            {
                UserId = id,
                PermissionId = permissionId
            });
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Разрешения пользователя успешно обновлены.",
            userId = id,
            permissionIds
        });
    }
}
