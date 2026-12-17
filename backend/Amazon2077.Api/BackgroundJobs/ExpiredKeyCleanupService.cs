using Amazon2077.Api.Infrastructure;
using Amazon2077.Api.Services;
using Microsoft.Extensions.Options;

namespace Amazon2077.Api.BackgroundJobs;

/// <summary>Deletes idempotency keys past their 24-hour lifetime. Orders keep their own copy of the key.</summary>
public class ExpiredKeyCleanupService(
    IServiceScopeFactory scopes,
    IOptions<IdempotencyOptions> options,
    ILogger<ExpiredKeyCleanupService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(options.Value.CleanupInterval);
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var deleted = await scope.ServiceProvider.GetRequiredService<IIdempotencyService>()
                    .DeleteExpiredAsync(stoppingToken);
                if (deleted > 0) logger.LogInformation("Deleted {Count} expired idempotency keys", deleted);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Idempotency key cleanup failed; trying again at the next interval");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
