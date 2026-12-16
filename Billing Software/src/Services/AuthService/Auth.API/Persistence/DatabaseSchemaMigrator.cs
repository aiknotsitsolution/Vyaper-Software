using System.Data;
using System.Data.Common;
using System.Reflection;

namespace Auth.API.Persistence;

public static class DatabaseSchemaMigrator
{
    private const string MigrationResourceMarker = ".database.migrations.";

    public static async Task ApplyAsync(DbConnection connection, CancellationToken cancellationToken = default)
    {
        var openedConnection = connection.State != ConnectionState.Open;
        if (openedConnection)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await ExecuteAsync(connection, """
                CREATE TABLE IF NOT EXISTS `__SchemaMigrations` (
                    `Version` VARCHAR(100) NOT NULL,
                    `AppliedAt` DATETIME(6) NOT NULL,
                    PRIMARY KEY (`Version`)
                ) ENGINE=InnoDB;
                """, cancellationToken);

            var assembly = Assembly.GetExecutingAssembly();
            var migrations = assembly.GetManifestResourceNames()
                .Where(name =>
                    name.Contains(MigrationResourceMarker, StringComparison.Ordinal)
                    && name.EndsWith(".sql", StringComparison.Ordinal))
                .OrderBy(name => name, StringComparer.Ordinal);

            foreach (var resourceName in migrations)
            {
                var markerIndex = resourceName.LastIndexOf(MigrationResourceMarker, StringComparison.Ordinal);
                var version = resourceName[(markerIndex + MigrationResourceMarker.Length)..^4];

                await using var checkCommand = connection.CreateCommand();
                checkCommand.CommandText = "SELECT COUNT(*) FROM `__SchemaMigrations` WHERE `Version` = @version";
                AddParameter(checkCommand, "@version", version);
                var migrationApplied = Convert.ToInt32(await checkCommand.ExecuteScalarAsync(cancellationToken));
                if (migrationApplied > 0)
                {
                    continue;
                }

                await using var stream = assembly.GetManifestResourceStream(resourceName)
                    ?? throw new InvalidOperationException($"Could not load database migration resource {resourceName}.");
                using var reader = new StreamReader(stream);
                var sql = await reader.ReadToEndAsync(cancellationToken);

                foreach (var statement in sql.Split(
                    ';',
                    StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
                {
                    await ExecuteAsync(connection, statement, cancellationToken);
                }

                await using var insertCommand = connection.CreateCommand();
                insertCommand.CommandText =
                    "INSERT INTO `__SchemaMigrations` (`Version`, `AppliedAt`) VALUES (@version, UTC_TIMESTAMP(6))";
                AddParameter(insertCommand, "@version", version);
                await insertCommand.ExecuteNonQueryAsync(cancellationToken);
            }
        }
        finally
        {
            if (openedConnection)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task ExecuteAsync(
        DbConnection connection,
        string sql,
        CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
