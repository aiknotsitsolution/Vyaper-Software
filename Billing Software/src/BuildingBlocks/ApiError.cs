namespace BuildingBlocks;

public sealed record ApiError(string Code, string Message, Guid TraceId);
