using Npgsql;

namespace Amazon2077.Api.Infrastructure;

public static class Database
{
    /// <summary>
    /// Accepts a normal .NET connection string, or the postgresql://user:password@host/database address that
    /// hosted databases such as Neon give you.
    /// </summary>
    public static string ConnectionString(string? configured)
    {
        if (string.IsNullOrWhiteSpace(configured))
            throw new InvalidOperationException("Set the database address in ConnectionStrings__Default.");

        configured = configured.Trim();
        if (!configured.StartsWith("postgres://") && !configured.StartsWith("postgresql://")) return configured;

        var uri = new Uri(configured);
        var login = uri.UserInfo.Split(':', 2);
        return new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port < 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(login[0]),
            Password = login.Length > 1 ? Uri.UnescapeDataString(login[1]) : null,
            SslMode = uri.Query.Contains("sslmode=disable") ? SslMode.Disable : SslMode.VerifyFull,
            // Hosted databases go to sleep after about five idle minutes and drop open connections, so let go first.
            ConnectionIdleLifetime = 60,
            MaxPoolSize = 20,
        }.ConnectionString;
    }
}
