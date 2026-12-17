using Amazon2077.Api.Data;
using Amazon2077.Api.Entities;
using Amazon2077.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Amazon2077.Api.Services;

public abstract record ClaimResult
{
    /// <summary>This request owns the key and must either complete or release it.</summary>
    public sealed record Claimed(Guid RecordId, Guid LockToken) : ClaimResult;

    /// <summary>The order already exists; return the saved response.</summary>
    public sealed record Replay(string ResponseBody) : ClaimResult;

    /// <summary>Another request with this key is being processed right now.</summary>
    public sealed record InProgress : ClaimResult;

    /// <summary>The key was already used for a different order.</summary>
    public sealed record HashMismatch : ClaimResult;
}

public interface IIdempotencyService
{
    Task<ClaimResult> ClaimAsync(string userId, string key, string requestHash, CancellationToken ct);

    /// <summary>
    /// Call first inside the order transaction. Locks the key row until commit and confirms that this
    /// request still owns it. Returns false if the claim was taken over, in which case nothing may be written.
    /// </summary>
    Task<bool> LockOwnedClaimAsync(ClaimResult.Claimed claim, CancellationToken ct);

    /// <summary>Call inside the order transaction, so the order and the saved response commit together or not at all.</summary>
    Task CompleteAsync(ClaimResult.Claimed claim, int statusCode, string responseBody, CancellationToken ct);

    /// <summary>Call after a rollback so the customer can fix the cart and try again.</summary>
    Task ReleaseAsync(ClaimResult.Claimed claim, CancellationToken ct);

    Task<int> DeleteExpiredAsync(CancellationToken ct);
}

/// <remarks>
/// The claim is committed on its own, BEFORE the order transaction starts. If it were part of that
/// transaction, parallel requests could not see the PROCESSING row: they would hang on the unique index
/// instead of getting an immediate 409. The price is that a crash can leave a PROCESSING row behind,
/// which the lease (LockedUntil) and the fencing token (LockToken) take care of.
/// </remarks>
public class IdempotencyService(
    AppDbContext db,
    TimeProvider clock,
    IOptions<IdempotencyOptions> options) : IIdempotencyService
{
    private const int MaxAttempts = 5;
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<ClaimResult> ClaimAsync(string userId, string key, string requestHash, CancellationToken ct)
    {
        // A loop, because the row can disappear (released or expired) between the insert and the read.
        for (var attempt = 0; attempt < MaxAttempts; attempt++)
        {
            var now = Now;
            var claim = new ClaimResult.Claimed(Guid.CreateVersion7(), Guid.NewGuid());
            var lockedUntil = now + options.Value.ProcessingLease;
            var expiresAt = now + options.Value.KeyTtl;

            // Atomic: the UNIQUE (UserId, Key) index lets exactly one of any number of parallel requests win.
            var inserted = await db.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO "IdempotencyKeys"
                    ("Id", "UserId", "Key", "RequestHash", "Status", "CreatedAt", "ExpiresAt", "LockToken", "LockedUntil")
                VALUES
                    ({claim.RecordId}, {userId}, {key}, {requestHash}, {IdempotencyStatus.Processing},
                     {now}, {expiresAt}, {claim.LockToken}, {lockedUntil})
                ON CONFLICT ("UserId", "Key") DO NOTHING
                """, ct);
            if (inserted == 1) return claim;

            var existing = await db.IdempotencyKeys.AsNoTracking()
                .SingleOrDefaultAsync(k => k.UserId == userId && k.Key == key, ct);
            if (existing is null) continue;

            var inFlight = existing.Status == IdempotencyStatus.Processing && existing.LockedUntil > now;

            if (existing.ExpiresAt <= now && !inFlight)
            {
                await db.IdempotencyKeys
                    .Where(k => k.Id == existing.Id && k.LockToken == existing.LockToken && k.ExpiresAt <= now)
                    .ExecuteDeleteAsync(ct);
                continue;
            }

            if (existing.RequestHash != requestHash) return new ClaimResult.HashMismatch();
            if (existing.Status == IdempotencyStatus.Completed) return new ClaimResult.Replay(existing.ResponseBody!);
            if (inFlight) return new ClaimResult.InProgress();

            // The previous owner crashed or stalled past its lease. Only one request can win this update.
            var takenOver = await db.IdempotencyKeys
                .Where(k => k.Id == existing.Id
                            && k.Status == IdempotencyStatus.Processing
                            && k.LockToken == existing.LockToken
                            && k.LockedUntil <= now)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(k => k.LockToken, claim.LockToken)
                    .SetProperty(k => k.LockedUntil, lockedUntil), ct);
            if (takenOver == 1) return claim with { RecordId = existing.Id };
        }

        return new ClaimResult.InProgress();
    }

    public async Task<bool> LockOwnedClaimAsync(ClaimResult.Claimed claim, CancellationToken ct)
    {
        var lockedUntil = Now + options.Value.ProcessingLease;
        return await Owned(claim).ExecuteUpdateAsync(s => s.SetProperty(k => k.LockedUntil, lockedUntil), ct) == 1;
    }

    public async Task CompleteAsync(ClaimResult.Claimed claim, int statusCode, string responseBody, CancellationToken ct)
    {
        var updated = await Owned(claim).ExecuteUpdateAsync(s => s
            .SetProperty(k => k.Status, IdempotencyStatus.Completed)
            .SetProperty(k => k.ResponseStatusCode, statusCode)
            .SetProperty(k => k.ResponseBody, responseBody), ct);
        if (updated != 1) throw new InvalidOperationException("Lost ownership of the idempotency key before commit.");
    }

    public Task ReleaseAsync(ClaimResult.Claimed claim, CancellationToken ct) =>
        Owned(claim).ExecuteDeleteAsync(ct);

    public Task<int> DeleteExpiredAsync(CancellationToken ct)
    {
        var now = Now;
        return db.IdempotencyKeys
            .Where(k => k.ExpiresAt < now && (k.Status == IdempotencyStatus.Completed || k.LockedUntil < now))
            .ExecuteDeleteAsync(ct);
    }

    private IQueryable<IdempotencyRecord> Owned(ClaimResult.Claimed claim) =>
        db.IdempotencyKeys.Where(k => k.Id == claim.RecordId
                                      && k.LockToken == claim.LockToken
                                      && k.Status == IdempotencyStatus.Processing);
}
