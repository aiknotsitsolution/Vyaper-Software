using System.Data;
using System.Data.Common;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;

namespace BuildingBlocks.Persistence;

public static class DatabaseSession
{
    public static async Task<string?> ResolveIdentityAsync(
        VyaperDbContext db,
        string? token,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        byte[] tokenBytes;
        try
        {
            tokenBytes = Convert.FromHexString(token);
        }
        catch (FormatException)
        {
            return null;
        }

        var tokenHash = SHA256.HashData(tokenBytes);
        var connection = db.Database.GetDbConnection();
        var openedConnection = connection.State != ConnectionState.Open;
        if (openedConnection)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT `identity`
                FROM `auth_sessions`
                WHERE `token_hash` = @tokenHash AND `expires_at` > UTC_TIMESTAMP(6)
                LIMIT 1
                """;
            AddParameter(command, "@tokenHash", tokenHash);
            return await command.ExecuteScalarAsync(cancellationToken) as string;
        }
        finally
        {
            if (openedConnection)
            {
                await connection.CloseAsync();
            }
        }
    }

    public static async Task<string?> ResolveUserIdAsync(
        VyaperDbContext db,
        string identity,
        CancellationToken cancellationToken)
    {
        var (column, value) = identity.StartsWith("email:", StringComparison.Ordinal)
            ? ("email", identity["email:".Length..])
            : identity.StartsWith("phone:", StringComparison.Ordinal)
                ? ("phone", identity["phone:".Length..])
                : (string.Empty, string.Empty);
        if (column.Length == 0)
        {
            return null;
        }

        var connection = db.Database.GetDbConnection();
        var openedConnection = connection.State != ConnectionState.Open;
        if (openedConnection)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = $"SELECT `id` FROM `users` WHERE `{column}` = @identity LIMIT 1";
            AddParameter(command, "@identity", value);
            return await command.ExecuteScalarAsync(cancellationToken) as string;
        }
        finally
        {
            if (openedConnection)
            {
                await connection.CloseAsync();
            }
        }
    }

    public static async Task<bool> IsBusinessMemberAsync(
        VyaperDbContext db,
        string userId,
        string businessId,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var openedConnection = connection.State != ConnectionState.Open;
        if (openedConnection)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT COUNT(*)
                FROM `business_memberships`
                WHERE `user_id` = @userId AND `business_id` = @businessId
                """;
            AddParameter(command, "@userId", userId);
            AddParameter(command, "@businessId", businessId);
            return Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken)) > 0;
        }
        finally
        {
            if (openedConnection)
            {
                await connection.CloseAsync();
            }
        }
    }

    public static void AddParameter(DbCommand command, string name, object? value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value ?? DBNull.Value;
        command.Parameters.Add(parameter);
    }
}
