using System.Data;
using System.Text.Json;
using BuildingBlocks.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("VyaparDatabase");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:VyaparDatabase must be configured for the Business API.");
}

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
builder.Services.AddDbContext<VyaperDbContext>(options => options.UseMySQL(connectionString));

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<VyaperDbContext>();
    var connection = db.Database.GetDbConnection();
    var openedConnection = connection.State != ConnectionState.Open;
    if (openedConnection)
    {
        await connection.OpenAsync();
    }

    try
    {
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS `business_memberships` (
                `id` CHAR(36) NOT NULL,
                `user_id` CHAR(36) NOT NULL,
                `business_id` CHAR(36) NOT NULL,
                `role_code` VARCHAR(32) NOT NULL,
                `created_at` DATETIME(6) NOT NULL,
                PRIMARY KEY (`id`),
                UNIQUE KEY `uq_business_memberships_user_business` (`user_id`, `business_id`),
                KEY `ix_business_memberships_business` (`business_id`)
            ) ENGINE=InnoDB;
            """;
        await command.ExecuteNonQueryAsync();
    }
    finally
    {
        if (openedConnection)
        {
            await connection.CloseAsync();
        }
    }
}

app.MapOpenApi();
if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");
app.MapGet("/api/v1/businesses/health", () => Results.Ok(new
{
    service = "Business.API",
    status = "Healthy",
    timestamp = DateTimeOffset.UtcNow
}));

app.MapGet("/api/v1/businesses", async (
    HttpRequest request,
    VyaperDbContext db,
    CancellationToken cancellationToken) =>
{
    var identity = await DatabaseSession.ResolveIdentityAsync(
        db,
        GetBearerToken(request),
        cancellationToken);
    if (identity is null)
    {
        return Results.Unauthorized();
    }

    var userId = await DatabaseSession.ResolveUserIdAsync(db, identity, cancellationToken);
    if (userId is null)
    {
        return Results.Ok(Array.Empty<BusinessResponse>());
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
        command.CommandText = """
            SELECT b.`id`, b.`name`, b.`currency_code`
            FROM `businesses` b
            INNER JOIN `business_memberships` m ON m.`business_id` = b.`id`
            WHERE m.`user_id` = @userId AND b.`is_active` = TRUE
            ORDER BY b.`created_at`, b.`name`
            """;
        DatabaseSession.AddParameter(command, "@userId", userId);

        var businesses = new List<BusinessResponse>();
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            businesses.Add(new BusinessResponse(
                reader.GetString(0),
                reader.GetString(1),
                reader.GetString(2)));
        }

        return Results.Ok(businesses);
    }
    finally
    {
        if (openedConnection)
        {
            await connection.CloseAsync();
        }
    }
});

app.MapPost("/api/v1/businesses", async (
    CreateBusinessRequest request,
    HttpRequest httpRequest,
    VyaperDbContext db,
    CancellationToken cancellationToken) =>
{
    var identity = await DatabaseSession.ResolveIdentityAsync(
        db,
        GetBearerToken(httpRequest),
        cancellationToken);
    if (identity is null)
    {
        return Results.Unauthorized();
    }

    var name = request.Name?.Trim();
    var category = request.Category?.Trim();
    var phone = request.Phone is null
        ? string.Empty
        : new string(request.Phone.Where(char.IsDigit).ToArray());
    if (string.IsNullOrWhiteSpace(name) || name.Length > 160)
    {
        return Results.BadRequest(new { message = "Business name is required and must be 160 characters or fewer." });
    }

    if (phone.Length is < 10 or > 15)
    {
        return Results.BadRequest(new { message = "Enter a valid business phone number." });
    }

    if (string.IsNullOrWhiteSpace(category) || category.Length > 120)
    {
        return Results.BadRequest(new { message = "Choose a business category." });
    }

    var businessId = Guid.NewGuid().ToString();
    var connection = db.Database.GetDbConnection();
    var openedConnection = connection.State != ConnectionState.Open;
    if (openedConnection)
    {
        await connection.OpenAsync(cancellationToken);
    }

    try
    {
        await using var transaction = await connection.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);

        string? email;
        string? identityPhone;
        if (identity.StartsWith("email:", StringComparison.Ordinal))
        {
            email = identity["email:".Length..];
            identityPhone = null;
        }
        else if (identity.StartsWith("phone:", StringComparison.Ordinal))
        {
            email = null;
            identityPhone = identity["phone:".Length..];
        }
        else
        {
            email = null;
            identityPhone = null;
        }
        if (email is null && identityPhone is null)
        {
            return Results.Unauthorized();
        }

        await using (var userCommand = connection.CreateCommand())
        {
            userCommand.Transaction = transaction;
            userCommand.CommandText = """
                INSERT INTO `users`
                    (`id`, `email`, `phone`, `display_name`, `created_at`)
                VALUES
                    (@id, @email, @phone, @displayName, UTC_TIMESTAMP(6))
                ON DUPLICATE KEY UPDATE `id` = `id`
                """;
            DatabaseSession.AddParameter(userCommand, "@id", Guid.NewGuid().ToString());
            DatabaseSession.AddParameter(userCommand, "@email", email);
            DatabaseSession.AddParameter(userCommand, "@phone", identityPhone);
            DatabaseSession.AddParameter(userCommand, "@displayName", name);
            await userCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        string? userId;
        await using (var userIdCommand = connection.CreateCommand())
        {
            userIdCommand.Transaction = transaction;
            userIdCommand.CommandText = email is not null
                ? "SELECT `id` FROM `users` WHERE `email` = @identity LIMIT 1"
                : "SELECT `id` FROM `users` WHERE `phone` = @identity LIMIT 1";
            DatabaseSession.AddParameter(userIdCommand, "@identity", email ?? identityPhone);
            userId = await userIdCommand.ExecuteScalarAsync(cancellationToken) as string;
        }

        if (userId is null)
        {
            return Results.Problem("The authenticated user could not be resolved.");
        }

        var today = DateTime.UtcNow.AddHours(5).AddMinutes(30).Date;
        var fiscalYearStart = today.Month >= 4 ? today.Year : today.Year - 1;
        var fiscalYearId = Guid.NewGuid().ToString();
        var settings = JsonSerializer.Serialize(new { category, phone });

        await using (var businessCommand = connection.CreateCommand())
        {
            businessCommand.Transaction = transaction;
            businessCommand.CommandText = """
                INSERT INTO `businesses`
                    (`id`, `name`, `currency_code`, `is_active`, `created_at`, `created_by`)
                VALUES
                    (@id, @name, 'INR', TRUE, UTC_TIMESTAMP(6), @createdBy)
                """;
            DatabaseSession.AddParameter(businessCommand, "@id", businessId);
            DatabaseSession.AddParameter(businessCommand, "@name", name);
            DatabaseSession.AddParameter(businessCommand, "@createdBy", userId);
            await businessCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var membershipCommand = connection.CreateCommand())
        {
            membershipCommand.Transaction = transaction;
            membershipCommand.CommandText = """
                INSERT INTO `business_memberships`
                    (`id`, `user_id`, `business_id`, `role_code`, `created_at`)
                VALUES
                    (@id, @userId, @businessId, 'owner', UTC_TIMESTAMP(6))
                """;
            DatabaseSession.AddParameter(membershipCommand, "@id", Guid.NewGuid().ToString());
            DatabaseSession.AddParameter(membershipCommand, "@userId", userId);
            DatabaseSession.AddParameter(membershipCommand, "@businessId", businessId);
            await membershipCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var settingsCommand = connection.CreateCommand())
        {
            settingsCommand.Transaction = transaction;
            settingsCommand.CommandText = """
                INSERT INTO `business_settings`
                    (`id`, `business_id`, `settings_json`, `created_at`, `created_by`)
                VALUES
                    (@id, @businessId, @settings, UTC_TIMESTAMP(6), @createdBy)
                """;
            DatabaseSession.AddParameter(settingsCommand, "@id", Guid.NewGuid().ToString());
            DatabaseSession.AddParameter(settingsCommand, "@businessId", businessId);
            DatabaseSession.AddParameter(settingsCommand, "@settings", settings);
            DatabaseSession.AddParameter(settingsCommand, "@createdBy", userId);
            await settingsCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var fiscalYearCommand = connection.CreateCommand())
        {
            fiscalYearCommand.Transaction = transaction;
            fiscalYearCommand.CommandText = """
                INSERT INTO `financial_years`
                    (`id`, `business_id`, `name`, `starts_on`, `ends_on`, `is_active`, `created_at`, `created_by`)
                VALUES
                    (@id, @businessId, @name, @startsOn, @endsOn, TRUE, UTC_TIMESTAMP(6), @createdBy)
                """;
            DatabaseSession.AddParameter(fiscalYearCommand, "@id", fiscalYearId);
            DatabaseSession.AddParameter(fiscalYearCommand, "@businessId", businessId);
            DatabaseSession.AddParameter(
                fiscalYearCommand,
                "@name",
                $"FY {fiscalYearStart}-{(fiscalYearStart + 1) % 100:D2}");
            DatabaseSession.AddParameter(fiscalYearCommand, "@startsOn", new DateTime(fiscalYearStart, 4, 1));
            DatabaseSession.AddParameter(fiscalYearCommand, "@endsOn", new DateTime(fiscalYearStart + 1, 3, 31));
            DatabaseSession.AddParameter(fiscalYearCommand, "@createdBy", userId);
            await fiscalYearCommand.ExecuteNonQueryAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new BusinessResponse(businessId, name, "INR"));
    }
    finally
    {
        if (openedConnection)
        {
            await connection.CloseAsync();
        }
    }
});

app.Run();

static string? GetBearerToken(HttpRequest request)
{
    var authorization = request.Headers.Authorization.ToString();
    return authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
        ? authorization["Bearer ".Length..].Trim()
        : null;
}

record CreateBusinessRequest(string? Name, string? Phone, string? Category);
record BusinessResponse(string Id, string Name, string CurrencyCode);
