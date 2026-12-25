
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WalletApi.DTOs;
using WalletApi.Services;

namespace WalletApi.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class BankCardController : ControllerBase
{
    private readonly IBankCardService _service;

    public BankCardController(IBankCardService service)
    {
        _service = service;
    }

    private int CurrentUserId =>
        int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // GET: api/BankCard/my
    [HttpGet("my")]
    public async Task<IActionResult> GetMyCards()
    {
        var cards = await _service.GetMyCardsAsync(CurrentUserId);

        var result = cards.Select(card => new
        {
            card.Id,
            card.CardholderName,
            CardNumber = $"**** **** **** {card.LastFourDigits}",
            card.ExpiryMonth,
            card.ExpiryYear,
            card.Balance,
            card.IsActive,
            card.CreatedAt
        });

        return Ok(result);
    }

    // GET: api/BankCard/5
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCard(int id)
    {
        try
        {
            var card = await _service.GetCardAsync(id, CurrentUserId);

            return Ok(new
            {
                card.Id,
                card.CardholderName,
                CardNumber = $"**** **** **** {card.LastFourDigits}",
                card.ExpiryMonth,
                card.ExpiryYear,
                card.Balance,
                card.IsActive,
                card.CreatedAt
            });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    // POST: api/BankCard
    [HttpPost]
    public async Task<IActionResult> CreateCard(
        [FromBody] CreateCardDto dto)
    {
        try
        {
            var card = await _service.CreateAsync(dto, CurrentUserId);

            return CreatedAtAction(
                nameof(GetCard),
                new { id = card.Id },
                new
                {
                    message = "Банковская карта успешно добавлена.",
                    card.Id,
                    card.CardholderName,
                    CardNumber = $"**** **** **** {card.LastFourDigits}",
                    card.ExpiryMonth,
                    card.ExpiryYear,
                    card.Balance,
                    card.IsActive
                });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
    
    
    // POST: api/BankCard/5/deposit-to-wallet
    [HttpPost("{id:int}/deposit-to-wallet")]
    public async Task<IActionResult> DepositToWallet(
        int id,
        [FromBody] CardOperationDto dto)
    {
        try
        {
            var result = await _service.DepositToWalletAsync(
                id,
                CurrentUserId,
                dto.Amount);

            return Ok(new
            {
                message = "Кошелёк успешно пополнен с банковской карты.",
                card = new
                {
                    result.Card.Id,
                    CardNumber = $"**** **** **** {result.Card.LastFourDigits}",
                    result.Card.Balance
                },
                wallet = new
                {
                    result.Wallet.Id,
                    result.Wallet.Amount,
                    result.Wallet.Limit
                },
                amount = dto.Amount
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

    // POST: api/BankCard/5/withdraw-from-wallet
    [HttpPost("{id:int}/withdraw-from-wallet")]
    public async Task<IActionResult> WithdrawFromWallet(
        int id,
        [FromBody] CardOperationDto dto)
    {
        try
        {
            var result = await _service.WithdrawFromWalletAsync(
                id,
                CurrentUserId,
                dto.Amount);

            return Ok(new
            {
                message = "Деньги успешно выведены на банковскую карту.",
                card = new
                {
                    result.Card.Id,
                    CardNumber = $"**** **** **** {result.Card.LastFourDigits}",
                    result.Card.Balance
                },
                wallet = new
                {
                    result.Wallet.Id,
                    result.Wallet.Amount,
                    result.Wallet.Limit
                },
                amount = dto.Amount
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

}
    