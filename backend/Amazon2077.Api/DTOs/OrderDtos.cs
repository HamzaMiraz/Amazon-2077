using System.ComponentModel.DataAnnotations;
using Amazon2077.Api.Entities;

namespace Amazon2077.Api.DTOs;

public class CreateOrderRequest
{
    [Required, MinLength(1, ErrorMessage = "Your cart is empty."), MaxLength(50)]
    public List<OrderItemRequest> Items { get; set; } = [];

    [Required]
    public ShippingAddressDto ShippingAddress { get; set; } = null!;

    [Required, EnumDataType(typeof(PaymentMethod))]
    public PaymentMethod? PaymentMethod { get; set; }
}

public class OrderItemRequest
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; set; }

    [Range(1, 1000)]
    public int Quantity { get; set; }
}

public class ShippingAddressDto
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = "";

    [Required, RegularExpression(@"^\s*(\+?88)?01[3-9](?:[\s-]?\d){8}\s*$",
        ErrorMessage = "Enter a valid Bangladeshi mobile number, e.g. 01712345678.")]
    public string Phone { get; set; } = "";

    [Required, StringLength(300, MinimumLength = 5)]
    public string AddressLine { get; set; } = "";

    [Required, StringLength(100, MinimumLength = 2)]
    public string City { get; set; } = "";

    [StringLength(500)]
    public string? Notes { get; set; }
}

public record OrderItemResponse(
    int ProductId,
    string ProductName,
    string ImageUrl,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal);

public record OrderResponse(
    Guid OrderId,
    string OrderNumber,
    string Status,
    string PaymentMethod,
    ShippingAddressDto ShippingAddress,
    IReadOnlyList<OrderItemResponse> Items,
    decimal Subtotal,
    decimal DeliveryFee,
    decimal Total,
    DateTime CreatedAt,
    string IdempotencyKey,
    bool IsIdempotentReplay);

/// <param name="Status">NOT_FOUND, PROCESSING or COMPLETED.</param>
public record CheckoutStatusResponse(string Status, OrderResponse? Order);

public record StockShortage(int ProductId, string ProductName, int Requested, int Available);
