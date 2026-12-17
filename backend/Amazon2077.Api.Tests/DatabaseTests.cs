using Amazon2077.Api.Infrastructure;
using Npgsql;

namespace Amazon2077.Api.Tests;

public class DatabaseTests
{
    [Fact]
    public void A_hosted_database_address_becomes_an_encrypted_connection_string()
    {
        var result = new NpgsqlConnectionStringBuilder(Database.ConnectionString(
            " postgresql://shop:p%40ss%3Aword@ep-demo.ap-southeast-1.aws.neon.tech/shopdb?sslmode=require&channel_binding=require "));

        Assert.Equal("ep-demo.ap-southeast-1.aws.neon.tech", result.Host);
        Assert.Equal(5432, result.Port);
        Assert.Equal("shopdb", result.Database);
        Assert.Equal("shop", result.Username);
        Assert.Equal("p@ss:word", result.Password);
        Assert.Equal(SslMode.VerifyFull, result.SslMode);
    }

    [Fact]
    public void A_normal_connection_string_is_left_alone() =>
        Assert.Equal("Host=localhost;Port=5433", Database.ConnectionString("Host=localhost;Port=5433"));

    [Fact]
    public void A_missing_address_is_reported_clearly() =>
        Assert.Contains("ConnectionStrings__Default", Assert.Throws<InvalidOperationException>(() => Database.ConnectionString("")).Message);
}
