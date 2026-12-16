using Microsoft.EntityFrameworkCore;

namespace BuildingBlocks.Persistence;

public sealed class VyaperDbContext(DbContextOptions<VyaperDbContext> options) : DbContext(options)
{
}
