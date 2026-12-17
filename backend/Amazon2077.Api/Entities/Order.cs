namespace Amazon2077.Api.Entities;

public enum OrderStatus
{
    Confirmed
}

public enum PaymentMethod
{
    CashOnDelivery,
    OnlineDemo
}

public class Order
{
    public Guid Id { get; set; }

    /// <summary>Short reference a customer can read out, e.g. A77-261217-K7M2QX4P.</summary>
    public required string OrderNumber { get; set; }

    public required string UserId { get; set; }

    /// <summary>
    /// The key this order was placed with. UNIQUE per user, so even if every other layer failed,
    /// or the row in IdempotencyKeys has long expired, one key can never own two orders.
    /// </summary>
    public required string IdempotencyKey { get; set; }

    public required string RequestHash { get; set; }

    public OrderStatus Status { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public required ShippingAddress ShippingAddress { get; set; }

    public decimal Subtotal { get; set; }
    public decimal DeliveryFee { get; set; }
    public decimal Total { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<OrderItem> Items { get; set; } = [];
}

public class OrderItem
{
    public long Id { get; set; }
    public Guid OrderId { get; set; }
    public int ProductId { get; set; }

    // Snapshot of the product at purchase time: later price or name changes must not rewrite history.
    public required string ProductName { get; set; }
    public required string ImageUrl { get; set; }
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
}

public class ShippingAddress
{
    public required string FullName { get; set; }
    public required string Phone { get; set; }
    public required string AddressLine { get; set; }
    public required string City { get; set; }
    public string? Notes { get; set; }
}
