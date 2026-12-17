using Amazon2077.Api.DTOs;
using Amazon2077.Api.Infrastructure;
using Amazon2077.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Amazon2077.Api.Controllers;

[ApiController]
[Route("api/orders")]
[Produces("application/json")]
public class OrdersController(IOrderService orders, ICurrentUser user, ReliabilityLab lab) : ControllerBase
{
    public const string IdempotencyKeyHeader = "Idempotency-Key";
    private const int MaxKeyLength = 128;

    /// <summary>Places an order exactly once per Idempotency-Key.</summary>
    /// <response code="201">Order created.</response>
    /// <response code="200">Same key and same order as before: the original order is returned, nothing new is created.</response>
    /// <response code="400">Missing Idempotency-Key or invalid order details.</response>
    /// <response code="409">Order is still being processed, or there is not enough stock (see "code").</response>
    /// <response code="422">The key was already used for a different order.</response>
    [HttpPost]
    [ProducesResponseType<OrderResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<OrderResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> PlaceOrder(
        [FromHeader(Name = IdempotencyKeyHeader)] string? idempotencyKey,
        [FromBody] CreateOrderRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
            return Error(400, "IDEMPOTENCY_KEY_REQUIRED", $"The {IdempotencyKeyHeader} header is required.");
        idempotencyKey = idempotencyKey.Trim();
        if (idempotencyKey.Length > MaxKeyLength)
            return Error(400, "IDEMPOTENCY_KEY_INVALID", $"The {IdempotencyKeyHeader} header can be at most {MaxKeyLength} characters.");

        var result = await orders.PlaceOrderAsync(user.Id, idempotencyKey, request, ct);

        if (lab.DropResponse && result is PlaceOrderResult.Created)
        {
            // Start answering before cutting the line. If nothing at all came back, Chrome would quietly resend the
            // POST by itself and the lab would have nothing to show. (Another reason the server must be idempotent.)
            Response.StatusCode = StatusCodes.Status201Created;
            Response.ContentLength = 1000;
            await Response.StartAsync(CancellationToken.None);
            await Response.Body.FlushAsync(CancellationToken.None);
            await Task.Delay(100, CancellationToken.None);
            HttpContext.Abort();
            return new EmptyResult();
        }

        switch (result)
        {
            case PlaceOrderResult.Created created:
                return CreatedAtAction(nameof(GetOrder), new { orderId = created.Order.OrderId }, created.Order);

            case PlaceOrderResult.Replayed replayed:
                Response.Headers["Idempotent-Replayed"] = "true";
                return Ok(replayed.Order);

            case PlaceOrderResult.InProgress:
                Response.Headers.RetryAfter = "1";
                return Error(409, "ORDER_IN_PROGRESS", "Order is already being processed, please wait.");

            case PlaceOrderResult.KeyReusedWithDifferentOrder:
                return Error(422, "IDEMPOTENCY_KEY_REUSED", "Idempotency key cannot be reused with modified cart items.");

            case PlaceOrderResult.InsufficientStock stock:
                return Error(409, "INSUFFICIENT_STOCK", "Some items in your cart are no longer available in that quantity.",
                    ("shortages", stock.Shortages));

            case PlaceOrderResult.ProductNotFound missing:
                return Error(400, "PRODUCT_NOT_FOUND", "One of the products in your cart no longer exists.",
                    ("productId", missing.ProductId));

            case PlaceOrderResult.QuantityTooHigh limit:
                return Error(400, "QUANTITY_LIMIT", $"You can order at most {limit.Max} of each product.",
                    ("productId", limit.ProductId));

            default:
                throw new InvalidOperationException($"Unhandled result {result.GetType().Name}");
        }
    }

    /// <summary>Lists the customer's most recent orders, newest first.</summary>
    [HttpGet]
    public Task<IReadOnlyList<OrderResponse>> GetOrders(CancellationToken ct) => orders.GetOrdersAsync(user.Id, ct);

    [HttpGet("{orderId:guid}")]
    [ProducesResponseType<OrderResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetOrder(Guid orderId, CancellationToken ct) =>
        await orders.GetOrderAsync(user.Id, orderId, ct) is { } order
            ? Ok(order)
            : Error(404, "ORDER_NOT_FOUND", "We could not find that order.");

    /// <summary>Answers "did my order go through?" after a lost connection.</summary>
    [HttpGet("checkout-status/{idempotencyKey}")]
    public Task<CheckoutStatusResponse> GetCheckoutStatus(string idempotencyKey, CancellationToken ct) =>
        orders.GetCheckoutStatusAsync(user.Id, idempotencyKey, ct);

    private ObjectResult Error(int status, string code, string detail, params (string Key, object Value)[] extras)
    {
        var problem = ProblemDetailsFactory.CreateProblemDetails(HttpContext, status, detail: detail);
        problem.Extensions["code"] = code;
        foreach (var (key, value) in extras) problem.Extensions[key] = value;
        return new ObjectResult(problem) { StatusCode = status };
    }
}
