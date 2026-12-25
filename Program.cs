using Microsoft.AspNetCore.Authorization;
using WalletApi.Authorization;
using Microsoft.OpenApi.Models;
using Microsoft.EntityFrameworkCore;
using WalletApi.Data;
using WalletApi.Repositories;
using WalletApi.Services;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using WalletApi.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Введите JWT токен. Например: Bearer eyJhbGciOiJIUzI1NiIs..."
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddControllers();

// Repositories
builder.Services.AddScoped<IWalletRepository, WalletRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IBankCardRepository, BankCardRepository>();

// Services
builder.Services.AddScoped<IWalletService, WalletService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IBankCardService, BankCardService>();

builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

var connectionString = builder.Configuration
    .GetConnectionString("DefaultConnection");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseMySql(
        connectionString,
        ServerVersion.AutoDetect(connectionString)
    ));

var jwtSettings = builder.Configuration.GetSection("Jwt");

var jwtKey = jwtSettings["Key"]
             ?? throw new InvalidOperationException("JWT Key не настроен.");

var jwtIssuer = jwtSettings["Issuer"]
                ?? throw new InvalidOperationException("JWT Issuer не настроен.");

var jwtAudience = jwtSettings["Audience"]
                  ?? throw new InvalidOperationException("JWT Audience не настроен.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,

            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,

            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtKey)),

            ClockSkew = TimeSpan.Zero
        };
    });

builder.Services.AddScoped<
    IAuthorizationHandler,
    PermissionAuthorizationHandler>();

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("Wallet.ViewAll", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.ViewAll")));

    options.AddPolicy("Wallet.ViewTransactions", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.ViewTransactions")));

    options.AddPolicy("Wallet.Edit", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.Edit")));

    options.AddPolicy("Wallet.Verify", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.Verify")));

    options.AddPolicy("Wallet.Deposit", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.Deposit")));

    options.AddPolicy("Wallet.Withdraw", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("Wallet.Withdraw")));

    options.AddPolicy("User.ViewAll", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("User.ViewAll")));

    options.AddPolicy("User.ManagePermissions", policy =>
        policy.Requirements.Add(
            new PermissionRequirement("User.ManagePermissions")));
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
