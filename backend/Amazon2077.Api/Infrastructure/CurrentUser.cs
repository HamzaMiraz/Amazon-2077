using System.Text.RegularExpressions;

namespace Amazon2077.Api.Infrastructure;

public interface ICurrentUser
{
    string Id { get; }
}

/// <summary>
/// Demo identity: reads an optional X-User-Id header and falls back to one shared demo customer.
/// This is NOT authentication. Replace it with the id from a verified token before going live.
/// </summary>
public partial class HeaderCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public const string HeaderName = "X-User-Id";
    public const string DemoUserId = "demo-customer";

    public string Id
    {
        get
        {
            var value = accessor.HttpContext?.Request.Headers[HeaderName].ToString();
            return value is not null && ValidId().IsMatch(value) ? value : DemoUserId;
        }
    }

    [GeneratedRegex("^[A-Za-z0-9_-]{1,64}$")]
    private static partial Regex ValidId();
}
