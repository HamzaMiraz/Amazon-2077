using Amazon2077.Api.Data;
using Amazon2077.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace Amazon2077.Api.Services;

public interface IProductService
{
    Task<IReadOnlyList<ProductResponse>> GetProductsAsync(string? category, string? search, CancellationToken ct);
    Task RestockAsync(CancellationToken ct);
}

public class ProductService(AppDbContext db) : IProductService
{
    public async Task<IReadOnlyList<ProductResponse>> GetProductsAsync(string? category, string? search, CancellationToken ct)
    {
        var query = db.Products.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category == category);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var escaped = search.Trim().Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_");
            query = query.Where(p => EF.Functions.ILike(p.Name, $"%{escaped}%", @"\")
                                     || EF.Functions.ILike(p.Category, $"%{escaped}%", @"\"));
        }

        return await query.OrderBy(p => p.Id)
            .Select(p => new ProductResponse(p.Id, p.Name, p.Description, p.Category, p.Price, p.ListPrice, p.ImageUrl, p.StockQuantity,
                p.Highlights, db.OrderItems.Where(i => i.ProductId == p.Id).Sum(i => i.Quantity)))
            .ToListAsync(ct);
    }

    /// <summary>
    /// Puts the demo catalogue back to its starting stock. This is a read-then-write update, so it relies on the
    /// xmin concurrency token: if an order changes a product in between, the save fails and we start again.
    /// </summary>
    public async Task RestockAsync(CancellationToken ct)
    {
        var initial = (await DbSeeder.ReadCatalogAsync(ct)).ToDictionary(p => p.Name, p => p.Stock);
        for (var attempt = 1; ; attempt++)
        {
            db.ChangeTracker.Clear();
            foreach (var product in await db.Products.OrderBy(p => p.Id).ToListAsync(ct))
                if (initial.TryGetValue(product.Name, out var stock)) product.StockQuantity = stock;
            try
            {
                await db.SaveChangesAsync(ct);
                return;
            }
            catch (DbUpdateConcurrencyException) when (attempt < 5)
            {
            }
        }
    }
}
