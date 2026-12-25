
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using WalletApi.DTOs;
using WalletApi.Services;

namespace WalletApi.Controllers;


/// Управление кошельками: создание, просмотр, изменение,
/// пополнение, снятие, идентификация и переводы.

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class WalletController : ControllerBase
{
    private readonly IWalletService _service;
    private readonly IAuthorizationService _authorizationService;

    
    /// Создаёт контроллер и подключает сервис кошельков
    /// и сервис проверки разрешений.
    
    public WalletController(
        IWalletService service,
        IAuthorizationService authorizationService)
    {
        _service = service;
        _authorizationService = authorizationService;
    }

    
    /// Возвращает ID текущего пользователя из JWT-токена.
    
    private int CurrentUserId =>
        int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    
    /// Проверяет, является ли текущий пользователь SuperAdmin.
    
    private bool IsSuperAdmin =>
        User.IsInRole("SuperAdmin");

    
    /// Проверяет наличие указанного разрешения у пользователя.
    /// SuperAdmin автоматически получает доступ.
    
    private async Task<bool> HasPermissionAsync(string permission)
    {
        if (IsSuperAdmin)
            return true;

        var result = await _authorizationService.AuthorizeAsync(
            User, permission);

        return result.Succeeded;
    }

    
    /// Возвращает список всех кошельков.
    /// Требуется разрешение Wallet.ViewAll.
    
    [Authorize(Policy = "Wallet.ViewAll")]
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var wallets = await _service.GetAllAsync();
        return Ok(wallets);
    }

    
    /// Возвращает кошелёк текущего авторизованного пользователя.
    
    [HttpGet("my")]
    public async Task<IActionResult> GetMy()
    {
        var wallet = await _service.GetMyAsync(CurrentUserId);

        if (wallet == null)
            return NotFound(new { message = "У вас ещё нет кошелька." });

        return Ok(wallet);
    }
    
    [HttpGet("recipient")]
    public async Task<IActionResult> GetRecipient(
        [FromQuery] string phoneNumber)
    {
        try
        {
            var recipient =
                await _service.GetRecipientByPhoneNumberAsync(phoneNumber);

            if (recipient == null)
                return NotFound(new
                {
                    message = "Пользователь с таким номером телефона не найден."
                });

            return Ok(new
            {
                fullName = recipient.FullName,
                phoneNumber = recipient.PhoneNumber
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
    
    /// Возвращает конкретный кошелёк по его ID.
    /// Требуется разрешение Wallet.ViewAll.
    
    [Authorize(Policy = "Wallet.ViewAll")]
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var wallet = await _service.GetByIdAsync(id);

        if (wallet == null)
            return NotFound(new { message = "Кошелёк не найден." });

        return Ok(wallet);
    }

    
    /// Создаёт новый кошелёк для текущего пользователя.
    
    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreateWalletDto dto)
    {
        try
        {
            var wallet = await _service.CreateAsync(dto, CurrentUserId);
            return StatusCode(201, wallet);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Изменяет данные кошелька.
    /// Владелец или пользователь с разрешением Wallet.Edit.
    
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateWalletDto dto)
    {
        try
        {
            bool canEditAnyWallet =
                await HasPermissionAsync("Wallet.Edit");

            var wallet = await _service.UpdateAsync(
                id,
                dto,
                CurrentUserId,
                canEditAnyWallet);

            return Ok(wallet);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Изменяет лимит кошелька.
    /// Доступен только SuperAdmin.
    [Authorize(Roles = "SuperAdmin")]
    [HttpPut("{id:int}/limit")]
    public async Task<IActionResult> ChangeLimit(
        int id,
        [FromBody] ChangeWalletLimitDto dto)
    {
        try
        {
            var wallet = await _service.ChangeLimitAsync(
                id,
                dto.Limit);

            return Ok(new
            {
                message = "Лимит кошелька успешно изменён.",
                wallet.Id,
                wallet.AccountNumber,
                wallet.Limit,
                wallet.Amount
            });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Пополняет баланс кошелька.
    /// Владелец или пользователь с разрешением Wallet.Deposit.
    
    [HttpPost("{id:int}/deposit")]
    public async Task<IActionResult> Deposit(
        int id,
        [FromBody] decimal amount)
    {
        try
        {
            bool canDepositAnyWallet =
                await HasPermissionAsync("Wallet.Deposit");

            var wallet = await _service.DepositAsync(
                id,
                amount,
                CurrentUserId,
                canDepositAnyWallet);

            return Ok(wallet);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Снимает деньги с баланса кошелька.
    /// Владелец или пользователь с разрешением Wallet.Withdraw.
    
    [HttpPost("{id:int}/withdraw")]
    public async Task<IActionResult> Withdraw(
        int id,
        [FromBody] decimal amount)
    {
        try
        {
            bool canWithdrawAnyWallet =
                await HasPermissionAsync("Wallet.Withdraw");

            var wallet = await _service.WithdrawAsync(
                id,
                amount,
                CurrentUserId,
                canWithdrawAnyWallet);

            return Ok(wallet);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Подтверждает идентификацию владельца кошелька.
    /// Требуется разрешение Wallet.Verify или роль SuperAdmin.
    
    [HttpPost("{id:int}/verify")]
    public async Task<IActionResult> VerifyIdentity(int id)
    {
        try
        {
            bool canVerify = await HasPermissionAsync("Wallet.Verify");

            if (!canVerify)
                return Forbid();

            var wallet = await _service.VerifyIdentityAsync(
                id,
                CurrentUserId,
                true);

            return Ok(wallet);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    
    /// Возвращает историю операций указанного кошелька.
    /// Владелец или пользователь с разрешением Wallet.ViewTransactions.
    
    [HttpGet("{id:int}/transactions")]
    public async Task<IActionResult> GetTransactions(int id)
    {
        try
        {
            bool canViewAnyTransactions =
                await HasPermissionAsync("Wallet.ViewTransactions");

            var transactions = await _service.GetTransactionsAsync(
                id,
                CurrentUserId,
                canViewAnyTransactions);

            return Ok(transactions);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    
    /// Переводит деньги с кошелька текущего пользователя
    /// на кошелёк получателя по номеру счёта.
    /// Проверяет баланс, лимит, статус и идентификацию обоих кошельков.
    
    [HttpPost("transfer")]
    public async Task<IActionResult> Transfer(
        [FromBody] TransferDto dto)
    {
        try
        {
            var result = await _service.TransferAsync(
                dto.RecipientPhoneNumber,
                dto.Amount,
                CurrentUserId);

            var transferDate = DateTime.UtcNow;

            return Ok(new
            {
                message = "Перевод успешно выполнен.",
                receiptNumber = $"WB-{Guid.NewGuid():N}".ToUpperInvariant(),
                transferDate,
                amount = dto.Amount,

                sender = new
                {
                    id = result.Sender.Id,
                    fullName = result.Sender.FullName,
                    phoneNumber = result.Sender.PhoneNumber,
                    accountNumber = result.Sender.AccountNumber,
                    balance = result.Sender.Amount
                },

                recipient = new
                {
                    id = result.Recipient.Id,
                    fullName = result.Recipient.FullName,
                    phoneNumber = result.Recipient.PhoneNumber,
                    accountNumber = result.Recipient.AccountNumber,
                    balance = result.Recipient.Amount
                }
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }
}
