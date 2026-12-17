using Microsoft.Extensions.Options;

namespace Amazon2077.Api.Infrastructure;

/// <summary>
/// Fault injection for demos and tests. Every switch is ignored unless ReliabilityLab:Enabled is true,
/// which is off by default and on in Development and in the public demo (render.yaml).
/// </summary>
public class ReliabilityLab(IHttpContextAccessor accessor, IOptions<ReliabilityLabOptions> options)
{
    public const string DelayHeader = "X-Lab-Delay-Ms";
    public const string DropResponseHeader = "X-Lab-Drop-Response";
    private const int MaxDelayMs = 10_000;

    public bool Enabled => options.Value.Enabled;

    /// <summary>Holds the order in the PROCESSING state for a while, like a slow server.</summary>
    public TimeSpan ProcessingDelay =>
        Enabled && int.TryParse(Header(DelayHeader), out var ms) && ms > 0
            ? TimeSpan.FromMilliseconds(Math.Min(ms, MaxDelayMs))
            : TimeSpan.Zero;

    /// <summary>Saves the order but cuts the connection before the customer hears about it.</summary>
    public bool DropResponse => Enabled && Header(DropResponseHeader) == "true";

    private string? Header(string name) => accessor.HttpContext?.Request.Headers[name].ToString();
}
