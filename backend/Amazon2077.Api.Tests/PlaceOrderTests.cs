using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Amazon2077.Api.DTOs;
using Amazon2077.Api.Entities;
using Amazon2077.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static Amazon2077.Api.Tests.ApiFixture;

namespace Amazon2077.Api.Tests;

public class PlaceOrderTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static string NewKey() => Guid.NewGuid().ToString();

    private static async Task<OrderResponse> ReadOrder(HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<OrderResponse>())!;

    private static async Task<string?> ReadCode(HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString();

    // (a) Double-click replay

    [Fact]
    public async Task Same_key_twice_creates_one_order_and_deducts_stock_once()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();

        var first = await api.PostOrderAsync(key, Order((product, 2)));
        var second = await api.PostOrderAsync(key, Order((product, 2)));

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var (a, b) = (await ReadOrder(first), await ReadOrder(second));
        Assert.Equal(a.OrderId, b.OrderId);
        Assert.False(a.IsIdempotentReplay);
        Assert.True(b.IsIdempotentReplay);
        Assert.Equal(1, await api.OrderCountAsync(product));
        Assert.Equal(8, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Items_in_a_different_order_or_split_lines_still_count_as_the_same_request()
    {
        var (p1, p2) = (await api.AddProductAsync(10), await api.AddProductAsync(10));
        var key = NewKey();

        await api.PostOrderAsync(key, Order((p1, 2), (p2, 1)));
        var replay = await api.PostOrderAsync(key, Order((p2, 1), (p1, 1), (p1, 1)));

        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        Assert.Equal(8, await api.StockOfAsync(p1));
    }

    // (b) Parallel requests

    [Fact]
    public async Task Thirty_parallel_requests_with_one_key_create_one_order()
    {
        var product = await api.AddProductAsync(stock: 100);
        var key = NewKey();

        var responses = await Task.WhenAll(Enumerable.Range(0, 30).Select(_ => api.PostOrderAsync(key, Order((product, 1)))));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.All(responses, r => Assert.Contains(r.StatusCode,
            new[] { HttpStatusCode.Created, HttpStatusCode.OK, HttpStatusCode.Conflict }));
        Assert.Equal(1, await api.OrderCountAsync(product));
        Assert.Equal(99, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Request_during_processing_gets_409_at_once_and_a_replay_afterwards()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();

        var slow = api.PostOrderAsync(key, Order((product, 1)), delayMs: 1500);
        await WaitForClaimAsync(key);
        var during = await api.PostOrderAsync(key, Order((product, 1)));

        Assert.False(slow.IsCompleted);
        Assert.Equal(HttpStatusCode.Conflict, during.StatusCode);
        Assert.Equal("ORDER_IN_PROGRESS", await ReadCode(during));
        Assert.Equal(HttpStatusCode.Created, (await slow).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.PostOrderAsync(key, Order((product, 1)))).StatusCode);
        Assert.Equal(9, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Parallel_customers_cannot_oversell_the_last_items()
    {
        var product = await api.AddProductAsync(stock: 5);

        var responses = await Task.WhenAll(Enumerable.Range(0, 25)
            .Select(i => api.PostOrderAsync(NewKey(), Order((product, 1)), userId: $"customer-{i}")));

        Assert.Equal(5, responses.Count(r => r.StatusCode == HttpStatusCode.Created));
        Assert.Equal(20, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        Assert.Equal(0, await api.StockOfAsync(product));
        Assert.Equal(5, await api.OrderCountAsync(product));
    }

    [Fact]
    public async Task Parallel_orders_for_the_same_products_in_opposite_order_do_not_deadlock()
    {
        var (p1, p2) = (await api.AddProductAsync(100), await api.AddProductAsync(100));

        var responses = await Task.WhenAll(Enumerable.Range(0, 30).Select(i =>
            api.PostOrderAsync(NewKey(), i % 2 == 0 ? Order((p1, 1), (p2, 1)) : Order((p2, 1), (p1, 1)))));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
        Assert.Equal(70, await api.StockOfAsync(p1));
        Assert.Equal(70, await api.StockOfAsync(p2));
    }

    // (c) Tampered requests

    [Fact]
    public async Task Reusing_a_key_with_a_changed_cart_returns_422_and_changes_nothing()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();
        await api.PostOrderAsync(key, Order((product, 1)));

        var tampered = await api.PostOrderAsync(key, Order((product, 5)));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, tampered.StatusCode);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED", await ReadCode(tampered));
        Assert.Equal(1, await api.OrderCountAsync(product));
        Assert.Equal(9, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Reusing_a_key_with_a_different_address_returns_422()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();
        await api.PostOrderAsync(key, Order((product, 1)));

        var changed = Order((product, 1));
        changed.ShippingAddress.AddressLine = "Somewhere else entirely";

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await api.PostOrderAsync(key, changed)).StatusCode);
    }

    // Validation

    [Fact]
    public async Task Missing_key_returns_400()
    {
        var product = await api.AddProductAsync(stock: 10);

        var response = await api.PostOrderAsync(key: null, Order((product, 1)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("IDEMPOTENCY_KEY_REQUIRED", await ReadCode(response));
        Assert.Equal(0, await api.OrderCountAsync(product));
    }

    [Fact]
    public async Task Empty_cart_bad_phone_and_excess_quantity_are_rejected()
    {
        var product = await api.AddProductAsync(stock: 1000);
        var badPhone = Order((product, 1));
        badPhone.ShippingAddress.Phone = "12345";

        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostOrderAsync(NewKey(), Order())).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostOrderAsync(NewKey(), badPhone)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PostOrderAsync(NewKey(), Order((product, 11)))).StatusCode);
        Assert.Equal(1000, await api.StockOfAsync(product));
    }

    // Failure and recovery

    [Fact]
    public async Task Out_of_stock_rolls_everything_back_and_frees_the_key()
    {
        var (plenty, scarce) = (await api.AddProductAsync(10), await api.AddProductAsync(1));
        var key = NewKey();

        var failed = await api.PostOrderAsync(key, Order((plenty, 3), (scarce, 2)));

        Assert.Equal(HttpStatusCode.Conflict, failed.StatusCode);
        Assert.Equal("INSUFFICIENT_STOCK", await ReadCode(failed));
        Assert.Equal(10, await api.StockOfAsync(plenty));
        Assert.Equal(1, await api.StockOfAsync(scarce));

        var retry = await api.PostOrderAsync(key, Order((plenty, 3), (scarce, 1)));
        Assert.Equal(HttpStatusCode.Created, retry.StatusCode);
        Assert.Equal(7, await api.StockOfAsync(plenty));
    }

    [Fact]
    public async Task Lost_response_is_recovered_by_retrying_with_the_same_key()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();

        await Assert.ThrowsAnyAsync<Exception>(() => api.PostOrderAsync(key, Order((product, 1)), dropResponse: true));

        var status = await api.CreateClient().GetFromJsonAsync<CheckoutStatusResponse>($"/api/orders/checkout-status/{key}");
        var retry = await api.PostOrderAsync(key, Order((product, 1)));

        Assert.Equal("COMPLETED", status!.Status);
        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
        Assert.Equal(status.Order!.OrderId, (await ReadOrder(retry)).OrderId);
        Assert.Equal(9, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Key_abandoned_by_a_crashed_server_is_taken_over_once_its_lease_ends()
    {
        var product = await api.AddProductAsync(stock: 100);
        var key = NewKey();
        await ClaimAsync(key, Order((product, 1))); // claimed, then "crashed": never completed or released

        Assert.Equal(HttpStatusCode.Conflict, (await api.PostOrderAsync(key, Order((product, 1)))).StatusCode);

        api.Clock.Advance(TimeSpan.FromMinutes(1));
        var retries = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => api.PostOrderAsync(key, Order((product, 1)))));

        Assert.Single(retries, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(99, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Stalled_request_whose_key_was_taken_over_cannot_create_a_second_order()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();

        var stalled = api.PostOrderAsync(key, Order((product, 1)), delayMs: 1500);
        await WaitForClaimAsync(key);
        api.Clock.Advance(TimeSpan.FromMinutes(1));
        var takeover = await api.PostOrderAsync(key, Order((product, 1)));

        Assert.False(stalled.IsCompleted);
        Assert.Equal(HttpStatusCode.Created, takeover.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await stalled).StatusCode);
        Assert.Equal(1, await api.OrderCountAsync(product));
        Assert.Equal(9, await api.StockOfAsync(product));
    }

    [Fact]
    public async Task Expired_key_is_cleaned_up_but_still_cannot_create_a_second_order()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();
        var original = await ReadOrder(await api.PostOrderAsync(key, Order((product, 1))));

        api.Clock.Advance(TimeSpan.FromHours(25));
        await using (var scope = api.Services.CreateAsyncScope())
            await scope.ServiceProvider.GetRequiredService<IIdempotencyService>().DeleteExpiredAsync(default);
        Assert.False(await api.WithDbAsync(db => db.IdempotencyKeys.AnyAsync(k => k.Key == key)));

        var late = await api.PostOrderAsync(key, Order((product, 1)));

        Assert.Equal(HttpStatusCode.OK, late.StatusCode);
        Assert.Equal(original.OrderId, (await ReadOrder(late)).OrderId);
        Assert.Equal(9, await api.StockOfAsync(product));
    }

    // Other rules

    [Fact]
    public async Task Customers_have_separate_keys_and_cannot_see_each_others_orders()
    {
        var product = await api.AddProductAsync(stock: 10);
        var key = NewKey();

        var alice = await api.PostOrderAsync(key, Order((product, 1)), userId: "alice");
        var bob = await api.PostOrderAsync(key, Order((product, 1)), userId: "bob");

        Assert.Equal(HttpStatusCode.Created, alice.StatusCode);
        Assert.Equal(HttpStatusCode.Created, bob.StatusCode);

        using var peek = new HttpRequestMessage(HttpMethod.Get, $"/api/orders/{(await ReadOrder(alice)).OrderId}");
        peek.Headers.Add("X-User-Id", "bob");
        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().SendAsync(peek)).StatusCode);
    }

    [Theory]
    [InlineData(1000, 1080)]
    [InlineData(5000, 5000)]
    public async Task Server_calculates_the_total_including_delivery(decimal price, decimal expectedTotal)
    {
        var product = await api.AddProductAsync(stock: 10, price);

        var order = await ReadOrder(await api.PostOrderAsync(NewKey(), Order((product, 1))));

        Assert.Equal(expectedTotal, order.Total);
    }

    [Fact]
    public async Task Catalogue_is_seeded_and_the_most_expensive_order_possible_does_not_overflow()
    {
        var products = (await api.CreateClient().GetFromJsonAsync<List<ProductResponse>>("/api/products"))!;
        var catalog = await Data.DbSeeder.ReadCatalogAsync();
        Assert.All(catalog, c => Assert.Contains(products, p => p.Name == c.Name));
        Assert.All(catalog, c => Assert.True(c.ListPrice is null || c.ListPrice > c.Price));

        var station = products.Single(p => p.Name == "Space Station");
        var order = await ReadOrder(await api.PostOrderAsync(NewKey(), Order((station.Id, 1))));
        Assert.Equal(station.Price, order.Total);

        var after = (await api.CreateClient().GetFromJsonAsync<List<ProductResponse>>("/api/products"))!;
        Assert.Equal(1, after.Single(p => p.Id == station.Id).UnitsSold);
    }

    [Fact]
    public async Task Database_itself_refuses_negative_stock_and_stale_product_updates()
    {
        var product = await api.AddProductAsync(stock: 1);

        await Assert.ThrowsAsync<Npgsql.PostgresException>(() => api.WithDbAsync(db =>
            db.Products.Where(p => p.Id == product).ExecuteUpdateAsync(s => s.SetProperty(p => p.StockQuantity, -1))));

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => api.WithDbAsync(async db =>
        {
            var tracked = await db.Products.SingleAsync(p => p.Id == product);
            await api.PostOrderAsync(NewKey(), Order((product, 1)));
            tracked.StockQuantity = 50;
            return await db.SaveChangesAsync();
        }));
        Assert.Equal(0, await api.StockOfAsync(product));
    }

    private async Task ClaimAsync(string key, CreateOrderRequest order)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var hash = RequestHasher.Hash(NormalizedOrder.From("demo-customer", order));
        var claim = await scope.ServiceProvider.GetRequiredService<IIdempotencyService>()
            .ClaimAsync("demo-customer", key, hash, default);
        Assert.IsType<ClaimResult.Claimed>(claim);
    }

    private async Task WaitForClaimAsync(string key)
    {
        for (var i = 0; i < 100; i++)
        {
            if (await api.WithDbAsync(db => db.IdempotencyKeys.AnyAsync(
                    k => k.Key == key && k.Status == IdempotencyStatus.Processing))) return;
            await Task.Delay(10);
        }
        Assert.Fail("The first request never claimed the key.");
    }
}
