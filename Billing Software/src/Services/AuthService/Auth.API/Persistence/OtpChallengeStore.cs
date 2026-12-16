using System.Data;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;

namespace Auth.API.Persistence;

public sealed class OtpChallengeStore(AuthDbContext db)
{
    private static readonly TimeSpan ChallengeLifetime = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60);
    private const int MaxAttempts = 5;
    private const int Pbkdf2Iterations = 100_000;

    public async Task<CreateOtpResult> CreateAsync(string identity, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var existing = await db.OtpChallenges.SingleOrDefaultAsync(
            challenge => challenge.Identity == identity,
            cancellationToken);

        if (existing is not null)
        {
            var remaining = existing.LastSentAt.Add(ResendCooldown) - now;
            if (remaining > TimeSpan.Zero)
            {
                await transaction.CommitAsync(cancellationToken);
                return new CreateOtpResult(
                    false,
                    null,
                    existing.ExpiresAt,
                    (int)Math.Ceiling(remaining.TotalSeconds));
            }
        }

        var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var salt = RandomNumberGenerator.GetBytes(16);
        var challenge = existing ?? new OtpChallengeRecord { Identity = identity };
        challenge.OtpSalt = salt;
        challenge.OtpHash = HashOtp(otp, salt);
        challenge.ExpiresAt = now.Add(ChallengeLifetime);
        challenge.LastSentAt = now;
        challenge.Attempts = 0;

        if (existing is null)
        {
            db.OtpChallenges.Add(challenge);
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new CreateOtpResult(true, otp, challenge.ExpiresAt, 0);
    }

    public async Task<string?> TryVerifyAsync(
        string identity,
        string? otp,
        CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);

        var challenge = await db.OtpChallenges.SingleOrDefaultAsync(
            item => item.Identity == identity,
            cancellationToken);

        if (challenge is null)
        {
            await transaction.CommitAsync(cancellationToken);
            return "OTP was not requested or has expired.";
        }

        if (challenge.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            db.OtpChallenges.Remove(challenge);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return "OTP has expired.";
        }

        if (challenge.Attempts >= MaxAttempts)
        {
            db.OtpChallenges.Remove(challenge);
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return "Too many invalid attempts.";
        }

        var suppliedHash = HashOtp(otp?.Trim() ?? string.Empty, challenge.OtpSalt);
        if (!CryptographicOperations.FixedTimeEquals(challenge.OtpHash, suppliedHash))
        {
            challenge.Attempts++;
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return "Invalid OTP.";
        }

        db.OtpChallenges.Remove(challenge);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return null;
    }

    public async Task<DateTimeOffset> CreateSessionAsync(
        string token,
        string identity,
        CancellationToken cancellationToken)
    {
        var expiresAt = DateTimeOffset.UtcNow.AddHours(8);
        db.Sessions.Add(new AuthSessionRecord
        {
            TokenHash = SHA256.HashData(Convert.FromHexString(token)),
            Identity = identity,
            ExpiresAt = expiresAt
        });
        await db.SaveChangesAsync(cancellationToken);
        return expiresAt;
    }

    public async Task<StoredSession?> GetSessionAsync(string token, CancellationToken cancellationToken)
    {
        byte[] tokenHash;
        try
        {
            tokenHash = SHA256.HashData(Convert.FromHexString(token));
        }
        catch (FormatException)
        {
            return null;
        }

        var session = await db.Sessions.SingleOrDefaultAsync(
            item => item.TokenHash == tokenHash,
            cancellationToken);

        if (session is null)
        {
            return null;
        }

        if (session.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            db.Sessions.Remove(session);
            await db.SaveChangesAsync(cancellationToken);
            return null;
        }

        return new StoredSession(session.Identity, session.ExpiresAt);
    }

    public async Task RemoveSessionAsync(string token, CancellationToken cancellationToken)
    {
        byte[] tokenHash;
        try
        {
            tokenHash = SHA256.HashData(Convert.FromHexString(token));
        }
        catch (FormatException)
        {
            return;
        }

        var session = await db.Sessions.SingleOrDefaultAsync(
            item => item.TokenHash == tokenHash,
            cancellationToken);
        if (session is null)
        {
            return;
        }

        db.Sessions.Remove(session);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static byte[] HashOtp(string otp, byte[] salt) =>
        Rfc2898DeriveBytes.Pbkdf2(otp, salt, Pbkdf2Iterations, HashAlgorithmName.SHA256, 32);
}

public sealed record CreateOtpResult(
    bool Created,
    string? Otp,
    DateTimeOffset ExpiresAt,
    int RetryAfterSeconds);

public sealed record StoredSession(string Identity, DateTimeOffset ExpiresAt);
