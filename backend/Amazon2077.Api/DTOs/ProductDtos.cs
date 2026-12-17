namespace Amazon2077.Api.DTOs;

public record ProductResponse(
    int Id,
    string Name,
    string Description,
    string Category,
    decimal Price,
    decimal? ListPrice,
    string ImageUrl,
    int StockQuantity,
    IReadOnlyList<string> Highlights,
    int UnitsSold);

public record StoreConfigResponse(
    string Currency,
    decimal DeliveryFee,
    decimal FreeDeliveryThreshold,
    int MaxQuantityPerItem,
    bool ReliabilityLabEnabled);
