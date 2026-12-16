using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Auth.API.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("VyaparDatabase");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:VyaparDatabase must be configured for the Auth API.");
}

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
builder.Services.AddDbContext<AuthDbContext>(options => options.UseMySQL(connectionString));
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(
                "http://localhost:5173",
                "http://localhost:5174",
                "http://127.0.0.1:5173",
                "http://127.0.0.1:5174")
            .AllowAnyHeader()
            .AllowAnyMethod());
});
builder.Services.AddScoped<OtpChallengeStore>();

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AuthDbContext>();
    await DatabaseSchemaMigrator.ApplyAsync(db.Database.GetDbConnection());
}

app.MapOpenApi();
app.UseCors("Frontend");
if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.MapControllers();
app.MapHealthChecks("/health");

var auth = app.MapGroup("/api/v1/auth");

auth.MapGet("/health", async (AuthDbContext db, CancellationToken cancellationToken) =>
{
    var canConnect = await db.Database.CanConnectAsync(cancellationToken);
    return Results.Json(new
    {
        service = "Auth.API",
        status = canConnect ? "Healthy" : "Unhealthy",
        timestamp = DateTimeOffset.UtcNow
    }, statusCode: canConnect ? StatusCodes.Status200OK : StatusCodes.Status503ServiceUnavailable);
});

auth.MapPost("/otp/send", async (
    SendOtpRequest request,
    OtpChallengeStore store,
    ILoggerFactory loggerFactory,
    CancellationToken cancellationToken) =>
{
    var identity = NormalizeIdentity(request);
    if (identity is null)
    {
        return Results.BadRequest(new ApiError("A valid phone number or email address is required."));
    }

    var challenge = await store.CreateAsync(identity, cancellationToken);
    if (!challenge.Created)
    {
        return Results.Json(
            new ApiError($"Please wait {challenge.RetryAfterSeconds} seconds before requesting another OTP."),
            statusCode: StatusCodes.Status429TooManyRequests);
    }

    var logger = loggerFactory.CreateLogger("OtpDelivery");
    if (app.Environment.IsDevelopment())
    {
        logger.LogInformation("Development OTP for {Identity}: {Otp}", identity, challenge.Otp);
    }
    else
    {
        logger.LogWarning("OTP delivery provider is not configured for {Identity}", identity);
    }

    var response = new SendOtpResponse(
        "OTP sent successfully.",
        challenge.ExpiresAt,
        challenge.RetryAfterSeconds,
        app.Environment.IsDevelopment() ? challenge.Otp : null);

    return Results.Ok(response);
});

auth.MapPost("/otp/verify", async (
    VerifyOtpRequest request,
    OtpChallengeStore store,
    CancellationToken cancellationToken) =>
{
    var identity = NormalizeVerifyIdentity(request);
    if (identity is null)
    {
        return Results.BadRequest(new ApiError("A valid phone number or email address is required."));
    }

    var error = await store.TryVerifyAsync(identity, request.Otp, cancellationToken);
    if (error is not null)
    {
        return Results.BadRequest(new ApiError(error));
    }

    var sessionToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
    var expiresAt = await store.CreateSessionAsync(sessionToken, identity, cancellationToken);

    return Results.Ok(new VerifyOtpResponse(
        "OTP verified successfully.",
        sessionToken,
        expiresAt));
});

auth.MapGet("/session", async (
    HttpRequest httpRequest,
    OtpChallengeStore store,
    CancellationToken cancellationToken) =>
{
    var authorization = httpRequest.Headers.Authorization.ToString();
    if (!authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        return Results.Unauthorized();
    }

    var token = authorization["Bearer ".Length..].Trim();
    var session = await store.GetSessionAsync(token, cancellationToken);
    if (session is null)
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new SessionResponse(session.Identity, session.ExpiresAt));
});

auth.MapPost("/logout", async (
    HttpRequest httpRequest,
    OtpChallengeStore store,
    CancellationToken cancellationToken) =>
{
    var authorization = httpRequest.Headers.Authorization.ToString();
    if (authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        var token = authorization["Bearer ".Length..].Trim();
        await store.RemoveSessionAsync(token, cancellationToken);
    }

    return Results.Ok(new { message = "Logged out successfully." });
});

app.Run();

static string? NormalizeIdentity(SendOtpRequest request)
{
    if (!string.IsNullOrWhiteSpace(request.Email))
    {
        var email = request.Email.Trim();
        return Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$", RegexOptions.IgnoreCase)
            ? $"email:{email.ToLowerInvariant()}"
            : null;
    }

    if (!string.IsNullOrWhiteSpace(request.Phone))
    {
        var phone = request.Phone.Trim();
        var digits = Regex.Replace(phone, @"\D", "");
        return digits.Length is >= 10 and <= 15 ? $"phone:{digits}" : null;
    }

    return null;
}

static string? NormalizeVerifyIdentity(VerifyOtpRequest request)
{
    if (!string.IsNullOrWhiteSpace(request.Email))
    {
        var email = request.Email.Trim();
        return Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$", RegexOptions.IgnoreCase)
            ? $"email:{email.ToLowerInvariant()}"
            : null;
    }

    if (!string.IsNullOrWhiteSpace(request.Phone))
    {
        var digits = Regex.Replace(request.Phone.Trim(), @"\D", "");
        return digits.Length is >= 10 and <= 15 ? $"phone:{digits}" : null;
    }

    return null;
}

record SendOtpRequest(string? Phone, string? Email);
record VerifyOtpRequest(string? Phone, string? Email, string Otp);
record ApiError(string Message);
record SendOtpResponse(string Message, DateTimeOffset ExpiresAt, int RetryAfterSeconds, string? DevelopmentOtp);
record VerifyOtpResponse(string Message, string AccessToken, DateTimeOffset ExpiresAt);
record SessionResponse(string Identity, DateTimeOffset ExpiresAt);
