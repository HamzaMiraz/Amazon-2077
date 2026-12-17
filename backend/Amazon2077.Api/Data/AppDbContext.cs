using Amazon2077.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Amazon2077.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<IdempotencyRecord> IdempotencyKeys => Set<IdempotencyRecord>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Product>(e =>
        {
            e.ToTable("Products", t =>
            {
                // Last line of defence against overselling: the database itself refuses negative stock.
                t.HasCheckConstraint("CK_Products_StockQuantity_NonNegative", "\"StockQuantity\" >= 0");
                t.HasCheckConstraint("CK_Products_Price_NonNegative", "\"Price\" >= 0");
            });
            e.Property(p => p.Name).HasMaxLength(200);
            e.Property(p => p.Description).HasMaxLength(1000);
            e.Property(p => p.Category).HasMaxLength(50);
            e.Property(p => p.ImageUrl).HasMaxLength(500);
            e.Property(p => p.Price).HasPrecision(18, 2);
            e.Property(p => p.ListPrice).HasPrecision(18, 2);
            e.Property(p => p.Version).IsRowVersion(); // maps to xmin
            e.HasIndex(p => p.Category);
        });

        model.Entity<Order>(e =>
        {
            e.ToTable("Orders");
            e.Property(o => o.Id).ValueGeneratedNever();
            e.Property(o => o.OrderNumber).HasMaxLength(32);
            e.Property(o => o.UserId).HasMaxLength(64);
            e.Property(o => o.IdempotencyKey).HasMaxLength(128);
            e.Property(o => o.RequestHash).HasMaxLength(64);
            e.Property(o => o.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(o => o.PaymentMethod).HasConversion<string>().HasMaxLength(30);
            e.Property(o => o.Subtotal).HasPrecision(18, 2);
            e.Property(o => o.DeliveryFee).HasPrecision(18, 2);
            e.Property(o => o.Total).HasPrecision(18, 2);
            e.OwnsOne(o => o.ShippingAddress, a =>
            {
                a.Property(x => x.FullName).HasMaxLength(100);
                a.Property(x => x.Phone).HasMaxLength(20);
                a.Property(x => x.AddressLine).HasMaxLength(300);
                a.Property(x => x.City).HasMaxLength(100);
                a.Property(x => x.Notes).HasMaxLength(500);
            });
            e.Navigation(o => o.ShippingAddress).IsRequired();
            e.HasMany(o => o.Items).WithOne().HasForeignKey(i => i.OrderId).OnDelete(DeleteBehavior.Cascade);

            e.HasIndex(o => o.OrderNumber).IsUnique();
            e.HasIndex(o => new { o.UserId, o.IdempotencyKey }).IsUnique();
            e.HasIndex(o => new { o.UserId, o.CreatedAt });
        });

        model.Entity<OrderItem>(e =>
        {
            e.ToTable("OrderItems", t =>
                t.HasCheckConstraint("CK_OrderItems_Quantity_Positive", "\"Quantity\" > 0"));
            e.Property(i => i.ProductName).HasMaxLength(200);
            e.Property(i => i.ImageUrl).HasMaxLength(500);
            e.Property(i => i.UnitPrice).HasPrecision(18, 2);
            e.HasOne<Product>().WithMany().HasForeignKey(i => i.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<IdempotencyRecord>(e =>
        {
            e.ToTable("IdempotencyKeys");
            e.Property(k => k.Id).ValueGeneratedNever();
            e.Property(k => k.Key).HasMaxLength(128);
            e.Property(k => k.UserId).HasMaxLength(64);
            e.Property(k => k.RequestHash).HasMaxLength(64);
            e.Property(k => k.Status).HasMaxLength(20);
            e.HasIndex(k => new { k.UserId, k.Key }).IsUnique();
            e.HasIndex(k => k.ExpiresAt);
        });
    }
}
