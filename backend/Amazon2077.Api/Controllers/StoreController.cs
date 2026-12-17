using Amazon2077.Api.DTOs;
using Amazon2077.Api.Infrastructure;
using Amazon2077.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Amazon2077.Api.Controllers;

[ApiController]
[Route("api")]
[Produces("application/json")]
public class StoreController(IOptions<StoreOptions> store, ReliabilityLab lab, IProductService products) : ControllerBase
{
    /// <summary>Lists products with live stock, optionally filtered by category and search text.</summary>
    [HttpGet("products")]
    public Task<IReadOnlyList<ProductResponse>> GetProducts(
        [FromQuery] string? category, [FromQuery] string? search, CancellationToken ct) =>
        products.GetProductsAsync(category, search, ct);

    /// <summary>Delivery prices and limits, so the website shows the same totals the server charges.</summary>
    [HttpGet("store/config")]
    public StoreConfigResponse GetConfig()
    {
        var s = store.Value;
        return new StoreConfigResponse(s.Currency, s.DeliveryFee, s.FreeDeliveryThreshold, s.MaxQuantityPerItem, lab.Enabled);
    }

    /// <summary>Resets the demo stock. Only available while the Reliability Lab is on.</summary>
    [HttpPost("lab/restock")]
    public async Task<IActionResult> Restock(CancellationToken ct)
    {
        if (!lab.Enabled) return NotFound();
        await products.RestockAsync(ct);
        return NoContent();
    }
}
