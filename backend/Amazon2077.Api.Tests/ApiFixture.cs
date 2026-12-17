using System.Net.Http.Json;
using Amazon2077.Api.Data;
using Amazon2077.Api.DTOs;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace Amazon2077.Api.Tests;

/// <summary>
/// Runs the real API against real PostgreSQL: unique indexes and row locks are what is being tested, so an
/// in-memory database would prove nothing. Each run gets its own database, which is dropped afterwards.
/// </summary>
public sealed class ApiFixture : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _connectionString = new NpgsqlConnectionStringBuilder(
        Environment.GetEnvironmentVariable("AMAZON2077_TEST_DB")
        ?? "Host=localhost;Port=5433;Username=amazon2077;Password=amazon2077_dev")
    {
        Database = $"amazon2077_test_{Guid.NewGuid():N}",
    }.ConnectionString;

    public TestClock Clock { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Default", _connectionString);
        builder.UseSetting("ReliabilityLab:Enabled", "true");
        builder.UseSetting("Logging:LogLevel:Default", "Warning");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Clock);
        });
    }

    public Task InitializeAsync()
    {
        _ = Server; // starts the app, which creates and seeds the database
        return Task.CompletedTask;
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await WithDbAsync(db => db.Database.EnsureDeletedAsync());
        await DisposeAsync();
    }

    public async Task<T> WithDbAsync<T>(Func<AppDbContext, Task<T>> action)
    {
        await using var scope = Services.CreateAsyncScope();
        return await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    /// <summary>Adds a product used by one test only, so tests cannot affect each other's stock.</summary>
    public Task<int> AddProductAsync(int stock, decimal price = 100) => WithDbAsync(async db =>
    {
        var product = new Entities.Product
        {
            Name = $"Test {Guid.NewGuid():N}", Description = "", Category = "Test", ImageUrl = "", Price = price, StockQuantity = stock,
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();
        return product.Id;
    });

    public Task<int> StockOfAsync(int productId) =>
        WithDbAsync(db => db.Products.Where(p => p.Id == productId).Select(p => p.StockQuantity).SingleAsync());

    public Task<int> OrderCountAsync(int productId) =>
        WithDbAsync(db => db.OrderItems.CountAsync(i => i.ProductId == productId));

    public static CreateOrderRequest Order(params (int ProductId, int Quantity)[] items) => new()
    {
        Items = items.Select(i => new OrderItemRequest { ProductId = i.ProductId, Quantity = i.Quantity }).ToList(),
        PaymentMethod = Entities.PaymentMethod.CashOnDelivery,
        ShippingAddress = new ShippingAddressDto
        {
            FullName = "Test Customer", Phone = "01712345678", AddressLine = "House 12, Road 5, Dhanmondi", City = "Dhaka",
        },
    };

    public async Task<HttpResponseMessage> PostOrderAsync(
        string? key, CreateOrderRequest order, int delayMs = 0, bool dropResponse = false, string? userId = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/orders") { Content = JsonContent.Create(order) };
        if (key is not null) request.Headers.Add("Idempotency-Key", key);
        if (delayMs > 0) request.Headers.Add("X-Lab-Delay-Ms", delayMs.ToString());
        if (dropResponse) request.Headers.Add("X-Lab-Drop-Response", "true");
        if (userId is not null) request.Headers.Add("X-User-Id", userId);
        return await CreateClient().SendAsync(request);
    }
}

public sealed class TestClock : TimeProvider
{
    private TimeSpan _offset;
    public override DateTimeOffset GetUtcNow() => System.GetUtcNow() + _offset;
    public void Advance(TimeSpan by) => _offset += by;
}
