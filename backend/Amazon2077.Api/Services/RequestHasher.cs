using System.Security.Cryptography;
using System.Text.Json;
using Amazon2077.Api.DTOs;
using Amazon2077.Api.Entities;

namespace Amazon2077.Api.Services;

public record CartLine(int ProductId, int Quantity);

/// <summary>An order request in canonical form: duplicate lines merged, items sorted, text trimmed.</summary>
public record NormalizedOrder(
    string UserId,
    IReadOnlyList<CartLine> Items,
    ShippingAddressDto ShippingAddress,
    PaymentMethod PaymentMethod)
{
    public static NormalizedOrder From(string userId, CreateOrderRequest request) => new(
        userId,
        request.Items
            .GroupBy(i => i.ProductId)
            .Select(g => new CartLine(g.Key, g.Sum(i => i.Quantity)))
            .OrderBy(i => i.ProductId)
            .ToList(),
        new ShippingAddressDto
        {
            FullName = request.ShippingAddress.FullName.Trim(),
            Phone = string.Concat(request.ShippingAddress.Phone.Where(c => char.IsDigit(c) || c == '+')),
            AddressLine = request.ShippingAddress.AddressLine.Trim(),
            City = request.ShippingAddress.City.Trim(),
            Notes = string.IsNullOrWhiteSpace(request.ShippingAddress.Notes) ? null : request.ShippingAddress.Notes.Trim(),
        },
        request.PaymentMethod!.Value);
}

public static class RequestHasher
{
    /// <summary>Deterministic SHA-256: the same purchase always gives the same hash, whatever order the items arrive in.</summary>
    public static string Hash(NormalizedOrder order)
    {
        var a = order.ShippingAddress;
        var canonical = JsonSerializer.SerializeToUtf8Bytes(new
        {
            userId = order.UserId,
            items = order.Items.Select(i => new { productId = i.ProductId, quantity = i.Quantity }),
            shippingAddress = new { a.FullName, a.Phone, a.AddressLine, a.City, a.Notes },
            paymentMethod = order.PaymentMethod.ToString(),
        });
        return Convert.ToHexStringLower(SHA256.HashData(canonical));
    }
}
