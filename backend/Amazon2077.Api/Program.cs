using System.Text.Json.Serialization;
using Amazon2077.Api.BackgroundJobs;
using Amazon2077.Api.Data;
using Amazon2077.Api.Infrastructure;
using Amazon2077.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.Configure<StoreOptions>(config.GetSection("Store"));
builder.Services.Configure<IdempotencyOptions>(config.GetSection("Idempotency"));
builder.Services.Configure<ReliabilityLabOptions>(config.GetSection("ReliabilityLab"));

builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    options.UseNpgsql(Database.ConnectionString(sp.GetRequiredService<IConfiguration>().GetConnectionString("Default"))));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HeaderCurrentUser>();
builder.Services.AddScoped<ReliabilityLab>();
builder.Services.AddScoped<IIdempotencyService, IdempotencyService>();
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddScoped<IProductService, ProductService>();
builder.Services.AddHostedService<ExpiredKeyCleanupService>();

builder.Services.AddProblemDetails();
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins([.. (config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? []).Select(origin => origin.Trim().TrimEnd('/'))])
    .AllowAnyHeader()
    .AllowAnyMethod()
    .WithExposedHeaders("Location", "Retry-After", "Idempotent-Replayed")));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new() { Title = "Amazon 2077 API", Version = "v1" });
    o.IncludeXmlComments(Path.Combine(AppContext.BaseDirectory, $"{typeof(Program).Assembly.GetName().Name}.xml"));
});

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await DbSeeder.SeedAsync(db);
}

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(o => o.DocumentTitle = "Amazon 2077 API");
    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
}

app.UseCors();
app.MapControllers();
app.MapGet("/health", () => "ok").ExcludeFromDescription();

app.Run();

public partial class Program;
