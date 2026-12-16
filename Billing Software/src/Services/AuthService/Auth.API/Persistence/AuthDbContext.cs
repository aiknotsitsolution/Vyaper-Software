using Microsoft.EntityFrameworkCore;

namespace Auth.API.Persistence;

public sealed class AuthDbContext(DbContextOptions<AuthDbContext> options) : DbContext(options)
{
    public DbSet<OtpChallengeRecord> OtpChallenges => Set<OtpChallengeRecord>();
    public DbSet<AuthSessionRecord> Sessions => Set<AuthSessionRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<OtpChallengeRecord>(entity =>
        {
            entity.ToTable("otp_challenges");
            entity.HasKey(challenge => challenge.Identity);
            entity.Property(challenge => challenge.Identity).HasColumnName("identity").HasMaxLength(320);
            entity.Property(challenge => challenge.OtpHash).HasColumnName("otp_hash").HasMaxLength(32).IsRequired();
            entity.Property(challenge => challenge.OtpSalt).HasColumnName("otp_salt").HasMaxLength(16).IsRequired();
            entity.Property(challenge => challenge.ExpiresAt).HasColumnName("expires_at");
            entity.Property(challenge => challenge.LastSentAt).HasColumnName("last_sent_at");
            entity.Property(challenge => challenge.Attempts).HasColumnName("attempts");
        });

        modelBuilder.Entity<AuthSessionRecord>(entity =>
        {
            entity.ToTable("auth_sessions");
            entity.HasKey(session => session.TokenHash);
            entity.Property(session => session.TokenHash).HasColumnName("token_hash").HasMaxLength(32);
            entity.Property(session => session.Identity).HasColumnName("identity").HasMaxLength(320).IsRequired();
            entity.Property(session => session.ExpiresAt).HasColumnName("expires_at");
            entity.HasIndex(session => session.ExpiresAt).HasDatabaseName("ix_auth_sessions_expires_at");
        });
    }
}

public sealed class OtpChallengeRecord
{
    public string Identity { get; set; } = null!;
    public byte[] OtpHash { get; set; } = [];
    public byte[] OtpSalt { get; set; } = [];
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset LastSentAt { get; set; }
    public int Attempts { get; set; }
}

public sealed class AuthSessionRecord
{
    public byte[] TokenHash { get; set; } = [];
    public string Identity { get; set; } = null!;
    public DateTimeOffset ExpiresAt { get; set; }
}
