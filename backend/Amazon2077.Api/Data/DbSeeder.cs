using System.Text.Json;
using Amazon2077.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Amazon2077.Api.Data;

public record CatalogEntry(
    string Image,
    string Name,
    string Category,
    decimal Price,
    decimal? ListPrice,
    int Stock,
    string Description,
    List<string> Highlights);

/// <summary>
/// Loads Data/catalog.json. Products are matched by name: new ones are added and existing ones get the file's
/// text and prices. Stock is only set when a product is first added, so a restart never undoes sales.
/// </summary>
public static class DbSeeder
{
    public static async Task<List<CatalogEntry>> ReadCatalogAsync(CancellationToken ct = default)
    {
        await using var file = File.OpenRead(Path.Combine(AppContext.BaseDirectory, "Data", "catalog.json"));
        return (await JsonSerializer.DeserializeAsync<List<CatalogEntry>>(file, JsonSerializerOptions.Web, ct))!;
    }

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        var existing = await db.Products.ToDictionaryAsync(p => p.Name, ct);
        foreach (var entry in await ReadCatalogAsync(ct))
        {
            if (!existing.TryGetValue(entry.Name, out var product))
            {
                product = new Product
                {
                    Name = entry.Name,
                    Category = entry.Category,
                    Description = entry.Description,
                    ImageUrl = "",
                    StockQuantity = entry.Stock,
                };
                db.Products.Add(product);
            }

            product.Category = entry.Category;
            product.Description = entry.Description;
            product.Price = entry.Price;
            product.ListPrice = entry.ListPrice;
            product.Highlights = entry.Highlights;
            product.ImageUrl = $"/products/{entry.Image}.jpg";
        }
        await db.SaveChangesAsync(ct);
    }
}
