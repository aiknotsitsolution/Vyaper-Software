var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();

var app = builder.Build();

app.MapOpenApi();
app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");
app.MapGet("/api/v1/billing/health", () => Results.Ok(new { service = "Billing.API", status = "Healthy", timestamp = DateTimeOffset.UtcNow }));

app.Run();
