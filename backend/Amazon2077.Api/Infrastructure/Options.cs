namespace Amazon2077.Api.Infrastructure;

public class StoreOptions
{
    public string Currency { get; set; } = "BDT";
    public decimal DeliveryFee { get; set; } = 80;
    public decimal FreeDeliveryThreshold { get; set; } = 5000;
    public int MaxQuantityPerItem { get; set; } = 10;

    public decimal DeliveryFeeFor(decimal subtotal) => subtotal >= FreeDeliveryThreshold ? 0 : DeliveryFee;
}

public class IdempotencyOptions
{
    public TimeSpan KeyTtl { get; set; } = TimeSpan.FromHours(24);
    public TimeSpan ProcessingLease { get; set; } = TimeSpan.FromSeconds(30);
    public TimeSpan CleanupInterval { get; set; } = TimeSpan.FromHours(1);
}

public class ReliabilityLabOptions
{
    public bool Enabled { get; set; }
}
