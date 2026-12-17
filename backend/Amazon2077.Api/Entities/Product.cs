namespace Amazon2077.Api.Entities;

public class Product
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public required string Category { get; set; }
    public decimal Price { get; set; }

    /// <summary>The normal price, when the product is on offer. Null otherwise.</summary>
    public decimal? ListPrice { get; set; }

    public List<string> Highlights { get; set; } = [];
    public required string ImageUrl { get; set; }
    public int StockQuantity { get; set; }

    /// <summary>PostgreSQL's xmin system column, used as an optimistic concurrency token for tracked updates.</summary>
    public uint Version { get; set; }
}
