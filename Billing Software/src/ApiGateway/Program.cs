var builder = WebApplication.CreateBuilder(args);

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();

app.MapReverseProxy();
app.MapGet("/api/v1/health", () => Results.Ok(new
{
    service = "ApiGateway",
    status = "Healthy",
    timestamp = DateTimeOffset.UtcNow
}));

app.Run();
