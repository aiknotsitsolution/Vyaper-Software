namespace BuildingBlocks;

public sealed class TenantContext
{
    public Guid? BusinessId { get; init; }
    public Guid? BranchId { get; init; }
}

public abstract class AuditableEntity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();
    public Guid BusinessId { get; protected set; }
    public Guid? BranchId { get; protected set; }
    public DateTimeOffset CreatedAt { get; protected set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? UpdatedAt { get; protected set; }
    public string CreatedBy { get; protected set; } = string.Empty;
    public string? UpdatedBy { get; protected set; }

    protected void SetTenant(Guid businessId, Guid? branchId, string userId)
    {
        BusinessId = businessId;
        BranchId = branchId;
        CreatedBy = userId;
    }

    public void Touch(string userId)
    {
        UpdatedAt = DateTimeOffset.UtcNow;
        UpdatedBy = userId;
    }
}
