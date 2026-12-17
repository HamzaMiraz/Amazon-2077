using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Amazon2077.Api.Data;
using Amazon2077.Api.DTOs;
using Amazon2077.Api.Entities;
using Amazon2077.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Amazon2077.Api.Services;

public abstract record PlaceOrderResult
{
    public sealed record Created(OrderResponse Order) : PlaceOrderResult;
    public sealed record Replayed(OrderResponse Order) : PlaceOrderResult;
    public sealed record InProgress : PlaceOrderResult;
    public sealed record KeyReusedWithDifferentOrder : PlaceOrderResult;
    public sealed record InsufficientStock(IReadOnlyList<StockShortage> Shortages) : PlaceOrderResult;
    public sealed record ProductNotFound(int ProductId) : PlaceOrderResult;
    public sealed record QuantityTooHigh(int ProductId, int Max) : PlaceOrderResult;
}

public interface IOrderService
{
    Task<PlaceOrderResult> PlaceOrderAsync(string userId, string key, CreateOrderRequest request, CancellationToken ct);
    Task<IReadOnlyList<OrderResponse>> GetOrdersAsync(string userId, CancellationToken ct);
    Task<OrderResponse?> GetOrderAsync(string userId, Guid orderId, CancellationToken ct);
    Task<CheckoutStatusResponse> GetCheckoutStatusAsync(string userId, string key, CancellationToken ct);
}

public class OrderService(
    AppDbContext db,
    IIdempotencyService idempotency,
    ReliabilityLab lab,
    TimeProvider clock,
    IOptions<StoreOptions> storeOptions,
    ILogger<OrderService> logger) : IOrderService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    public async Task<PlaceOrderResult> PlaceOrderAsync(
        string userId, string key, CreateOrderRequest request, CancellationToken ct)
    {
        var order = NormalizedOrder.From(userId, request);
        var max = storeOptions.Value.MaxQuantityPerItem;
        if (order.Items.FirstOrDefault(i => i.Quantity > max) is { } tooMany)
            return new PlaceOrderResult.QuantityTooHigh(tooMany.ProductId, max);

        var hash = RequestHasher.Hash(order);
        return await idempotency.ClaimAsync(userId, key, hash, ct) switch
        {
            ClaimResult.Claimed claim => await ProcessClaimedAsync(claim, key, hash, order),
            ClaimResult.Replay replay => new PlaceOrderResult.Replayed(AsReplay(replay.ResponseBody)),
            ClaimResult.HashMismatch => new PlaceOrderResult.KeyReusedWithDifferentOrder(),
            _ => new PlaceOrderResult.InProgress(),
        };
    }

    /// <remarks>
    /// Takes no CancellationToken on purpose. Once the key is claimed, the order runs to the end even if the
    /// customer closes the tab; their next attempt with the same key then gets the saved result.
    /// </remarks>
    private async Task<PlaceOrderResult> ProcessClaimedAsync(
        ClaimResult.Claimed claim, string key, string hash, NormalizedOrder order)
    {
        PlaceOrderResult? result = null;
        try
        {
            if (lab.ProcessingDelay > TimeSpan.Zero) await Task.Delay(lab.ProcessingDelay);
            result = await ExecuteInTransactionAsync(claim, key, hash, order);
            return result;
        }
        finally
        {
            // Anything but a saved order was rolled back, so free the key for another try.
            if (result is not (PlaceOrderResult.Created or PlaceOrderResult.Replayed)) await TryReleaseAsync(claim);
        }
    }

    private async Task<PlaceOrderResult> ExecuteInTransactionAsync(
        ClaimResult.Claimed claim, string key, string hash, NormalizedOrder input)
    {
        var ct = CancellationToken.None;
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        if (!await idempotency.LockOwnedClaimAsync(claim, ct)) return new PlaceOrderResult.InProgress();

        // The key row may have expired while the order it created lives on.
        var previous = await db.Orders.AsNoTracking().Include(o => o.Items)
            .SingleOrDefaultAsync(o => o.UserId == input.UserId && o.IdempotencyKey == key, ct);
        if (previous is not null)
        {
            if (previous.RequestHash != hash) return new PlaceOrderResult.KeyReusedWithDifferentOrder();
            var saved = ToResponse(previous);
            await idempotency.CompleteAsync(claim, StatusCodes.Status201Created, JsonSerializer.Serialize(saved, Json), ct);
            await tx.CommitAsync(ct);
            return new PlaceOrderResult.Replayed(saved with { IsIdempotentReplay = true });
        }

        if (await DeductStockAsync(input.Items, ct) is { } rejection) return rejection;

        var order = await BuildOrderAsync(key, hash, input, ct);
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);

        var response = ToResponse(order);
        await idempotency.CompleteAsync(claim, StatusCodes.Status201Created, JsonSerializer.Serialize(response, Json), ct);
        await tx.CommitAsync(ct);

        logger.LogInformation("Order {OrderNumber} created for {UserId}", order.OrderNumber, order.UserId);
        return new PlaceOrderResult.Created(response);
    }

    /// <summary>
    /// Check and deduct in one UPDATE, so two customers can never both take the last item.
    /// Items are sorted by product id, so parallel orders lock rows in the same order and cannot deadlock.
    /// </summary>
    private async Task<PlaceOrderResult?> DeductStockAsync(IReadOnlyList<CartLine> items, CancellationToken ct)
    {
        var shortages = new List<StockShortage>();
        foreach (var item in items)
        {
            var updated = await db.Products
                .Where(p => p.Id == item.ProductId && p.StockQuantity >= item.Quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, p => p.StockQuantity - item.Quantity), ct);
            if (updated == 1) continue;

            var product = await db.Products.AsNoTracking().SingleOrDefaultAsync(p => p.Id == item.ProductId, ct);
            if (product is null) return new PlaceOrderResult.ProductNotFound(item.ProductId);
            shortages.Add(new StockShortage(product.Id, product.Name, item.Quantity, product.StockQuantity));
        }

        return shortages.Count > 0 ? new PlaceOrderResult.InsufficientStock(shortages) : null;
    }

    private async Task<Order> BuildOrderAsync(string key, string hash, NormalizedOrder input, CancellationToken ct)
    {
        var ids = input.Items.Select(i => i.ProductId).ToList();
        var products = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);

        // Prices always come from the database, never from the browser.
        var items = input.Items.Select(i => new OrderItem
        {
            ProductId = i.ProductId,
            ProductName = products[i.ProductId].Name,
            ImageUrl = products[i.ProductId].ImageUrl,
            UnitPrice = products[i.ProductId].Price,
            Quantity = i.Quantity,
        }).ToList();
        var subtotal = items.Sum(i => i.UnitPrice * i.Quantity);
        var deliveryFee = storeOptions.Value.DeliveryFeeFor(subtotal);
        var now = clock.GetUtcNow().UtcDateTime;
        now = now.AddTicks(-(now.Ticks % TimeSpan.TicksPerMillisecond));
        var localDate = now.AddHours(6); // Bangladesh time, so the number matches the date the customer sees
        var address = input.ShippingAddress;

        return new Order
        {
            Id = Guid.CreateVersion7(),
            OrderNumber = $"A77-{localDate:yyMMdd}-{RandomNumberGenerator.GetString("23456789ABCDEFGHJKMNPQRSTVWXYZ", 8)}",
            UserId = input.UserId,
            IdempotencyKey = key,
            RequestHash = hash,
            Status = OrderStatus.Confirmed,
            PaymentMethod = input.PaymentMethod,
            ShippingAddress = new ShippingAddress
            {
                FullName = address.FullName,
                Phone = address.Phone,
                AddressLine = address.AddressLine,
                City = address.City,
                Notes = address.Notes,
            },
            Items = items,
            Subtotal = subtotal,
            DeliveryFee = deliveryFee,
            Total = subtotal + deliveryFee,
            CreatedAt = now,
        };
    }

    public async Task<IReadOnlyList<OrderResponse>> GetOrdersAsync(string userId, CancellationToken ct)
    {
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items)
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .Take(100)
            .ToListAsync(ct);
        return orders.Select(ToResponse).ToList();
    }

    public async Task<OrderResponse?> GetOrderAsync(string userId, Guid orderId, CancellationToken ct)
    {
        var order = await db.Orders.AsNoTracking().Include(o => o.Items)
            .SingleOrDefaultAsync(o => o.UserId == userId && o.Id == orderId, ct);
        return order is null ? null : ToResponse(order);
    }

    public async Task<CheckoutStatusResponse> GetCheckoutStatusAsync(string userId, string key, CancellationToken ct)
    {
        // Read the key before the order: an order that commits in between is then still found.
        var processing = await db.IdempotencyKeys.AsNoTracking()
            .AnyAsync(k => k.UserId == userId && k.Key == key && k.Status == IdempotencyStatus.Processing, ct);
        var order = await db.Orders.AsNoTracking().Include(o => o.Items)
            .SingleOrDefaultAsync(o => o.UserId == userId && o.IdempotencyKey == key, ct);

        if (order is not null) return new CheckoutStatusResponse(IdempotencyStatus.Completed, ToResponse(order));
        return new CheckoutStatusResponse(processing ? IdempotencyStatus.Processing : "NOT_FOUND", null);
    }

    private async Task TryReleaseAsync(ClaimResult.Claimed claim)
    {
        try
        {
            await idempotency.ReleaseAsync(claim, CancellationToken.None);
        }
        catch (Exception ex)
        {
            // Not fatal: the lease runs out and the next attempt takes the key over.
            logger.LogWarning(ex, "Could not release idempotency claim {ClaimId}", claim.RecordId);
        }
    }

    private static OrderResponse AsReplay(string body) =>
        JsonSerializer.Deserialize<OrderResponse>(body, Json)! with { IsIdempotentReplay = true };

    private static OrderResponse ToResponse(Order o) => new(
        o.Id,
        o.OrderNumber,
        o.Status.ToString(),
        o.PaymentMethod.ToString(),
        new ShippingAddressDto
        {
            FullName = o.ShippingAddress.FullName,
            Phone = o.ShippingAddress.Phone,
            AddressLine = o.ShippingAddress.AddressLine,
            City = o.ShippingAddress.City,
            Notes = o.ShippingAddress.Notes,
        },
        o.Items.OrderBy(i => i.ProductId)
            .Select(i => new OrderItemResponse(i.ProductId, i.ProductName, i.ImageUrl, i.UnitPrice, i.Quantity, i.UnitPrice * i.Quantity))
            .ToList(),
        o.Subtotal,
        o.DeliveryFee,
        o.Total,
        o.CreatedAt,
        o.IdempotencyKey,
        IsIdempotentReplay: false);
}
