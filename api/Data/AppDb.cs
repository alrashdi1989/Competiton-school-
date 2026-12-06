using Microsoft.EntityFrameworkCore;
using Tahadi.Api.Domain;

namespace Tahadi.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Competition> Competitions => Set<Competition>();
    public DbSet<School> Schools => Set<School>();
    public DbSet<Attempt> Attempts => Set<Attempt>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<School>(e =>
        {
            e.Property(s => s.Name).HasMaxLength(60).IsRequired();
            e.HasIndex(s => s.Name).IsUnique();
            e.HasIndex(s => s.Token).IsUnique();
            e.HasMany(s => s.Attempts).WithOne().HasForeignKey(a => a.SchoolId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Attempt>().HasIndex(a => new { a.SchoolId, a.Level }).IsUnique();
    }

    public async Task<Competition> CompetitionAsync()
        => await Competitions.FirstOrDefaultAsync() ?? Competitions.Add(new Competition { Id = 1 }).Entity;
}
