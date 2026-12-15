using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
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
builder.Services.AddSingleton<OtpChallengeStore>();

var app = builder.Build();

app.MapOpenApi();
app.UseCors("Frontend");
app.UseHttpsRedirection();
app.MapControllers();
app.MapHealthChecks("/health");

var auth = app.MapGroup("/api/v1/auth");

auth.MapGet("/health", () => Results.Ok(new
{
    service = "Auth.API",
    status = "Healthy",
    timestamp = DateTimeOffset.UtcNow
}));

auth.MapPost("/otp/send", (SendOtpRequest request, OtpChallengeStore store, ILoggerFactory loggerFactory) =>
{
    var identity = NormalizeIdentity(request);
    if (identity is null)
    {
        return Results.BadRequest(new ApiError("A valid phone number or email address is required."));
    }

    if (!store.TryCreate(identity, out var challenge, out var retryAfterSeconds))
    {
        return Results.Json(
            new ApiError($"Please wait {retryAfterSeconds} seconds before requesting another OTP."),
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
        retryAfterSeconds,
        app.Environment.IsDevelopment() ? challenge.Otp : null);

    return Results.Ok(response);
});

auth.MapPost("/otp/verify", (VerifyOtpRequest request, OtpChallengeStore store) =>
{
    var identity = NormalizeVerifyIdentity(request);
    if (identity is null)
    {
        return Results.BadRequest(new ApiError("A valid phone number or email address is required."));
    }

    if (!store.TryVerify(identity, request.Otp, out var error))
    {
        return Results.BadRequest(new ApiError(error));
    }

    var sessionToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
    store.CreateSession(sessionToken, identity);

    return Results.Ok(new VerifyOtpResponse(
        "OTP verified successfully.",
        sessionToken,
        DateTimeOffset.UtcNow.AddHours(8)));
});

auth.MapGet("/session", (HttpRequest httpRequest, OtpChallengeStore store) =>
{
    var authorization = httpRequest.Headers.Authorization.ToString();
    if (!authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        return Results.Unauthorized();
    }

    var token = authorization["Bearer ".Length..].Trim();
    if (!store.TryGetSession(token, out var identity, out var expiresAt))
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new SessionResponse(identity, expiresAt));
});

auth.MapPost("/logout", (HttpRequest httpRequest, OtpChallengeStore store) =>
{
    var authorization = httpRequest.Headers.Authorization.ToString();
    if (authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        var token = authorization["Bearer ".Length..].Trim();
        store.RemoveSession(token);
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

sealed record OtpChallenge(string Otp, DateTimeOffset ExpiresAt, DateTimeOffset LastSentAt, int Attempts);

sealed class OtpChallengeStore
{
    private readonly ConcurrentDictionary<string, OtpChallenge> _challenges = new();
    private readonly ConcurrentDictionary<string, Session> _sessions = new();
    private static readonly TimeSpan ChallengeLifetime = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60);

    public bool TryCreate(string identity, out OtpChallenge challenge, out int retryAfterSeconds)
    {
        retryAfterSeconds = 0;
        var now = DateTimeOffset.UtcNow;

        if (_challenges.TryGetValue(identity, out var existing))
        {
            var remaining = existing.LastSentAt.Add(ResendCooldown) - now;
            if (remaining > TimeSpan.Zero)
            {
                challenge = existing;
                retryAfterSeconds = (int)Math.Ceiling(remaining.TotalSeconds);
                return false;
            }
        }

        var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        challenge = new OtpChallenge(otp, now.Add(ChallengeLifetime), now, 0);
        _challenges[identity] = challenge;
        return true;
    }

    public bool TryVerify(string identity, string otp, out string error)
    {
        error = "Invalid OTP.";
        if (!_challenges.TryGetValue(identity, out var challenge))
        {
            error = "OTP was not requested or has expired.";
            return false;
        }

        if (challenge.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            _challenges.TryRemove(identity, out _);
            error = "OTP has expired.";
            return false;
        }

        if (challenge.Attempts >= 5)
        {
            _challenges.TryRemove(identity, out _);
            error = "Too many invalid attempts.";
            return false;
        }

        if (!string.Equals(challenge.Otp, otp?.Trim(), StringComparison.Ordinal))
        {
            _challenges[identity] = challenge with { Attempts = challenge.Attempts + 1 };
            error = "Invalid OTP.";
            return false;
        }

        _challenges.TryRemove(identity, out _);
        return true;
    }

    public void CreateSession(string token, string identity)
    {
        _sessions[token] = new Session(identity, DateTimeOffset.UtcNow.AddHours(8));
    }

    public bool TryGetSession(string token, out string identity, out DateTimeOffset expiresAt)
    {
        if (_sessions.TryGetValue(token, out var session) && session.ExpiresAt > DateTimeOffset.UtcNow)
        {
            identity = session.Identity;
            expiresAt = session.ExpiresAt;
            return true;
        }

        identity = string.Empty;
        expiresAt = default;
        return false;
    }

    public void RemoveSession(string token) => _sessions.TryRemove(token, out _);

    private sealed record Session(string Identity, DateTimeOffset ExpiresAt);
}
