namespace Amazon2077.Api.Entities;

public static class IdempotencyStatus
{
    public const string Processing = "PROCESSING";
    public const string Completed = "COMPLETED";
}

/// <summary>Row in the IdempotencyKeys table. UNIQUE (UserId, Key).</summary>
public class IdempotencyRecord
{
    public Guid Id { get; set; }
    public required string Key { get; set; }
    public required string UserId { get; set; }
    public required string RequestHash { get; set; }
    public required string Status { get; set; }
    public int? ResponseStatusCode { get; set; }
    public string? ResponseBody { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }

    /// <summary>Identifies which request currently owns a PROCESSING row (a fencing token).</summary>
    public Guid LockToken { get; set; }

    /// <summary>After this moment a PROCESSING row is considered abandoned (the server crashed) and may be taken over.</summary>
    public DateTime LockedUntil { get; set; }
}
