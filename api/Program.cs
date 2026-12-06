using Microsoft.EntityFrameworkCore;
using Tahadi.Api;
using Tahadi.Api.Data;

var builder = WebApplication.CreateBuilder(args);

if (string.IsNullOrWhiteSpace(builder.Configuration["Admin:Pin"]))
    throw new InvalidOperationException("Set the organizer PIN: configuration key Admin:Pin (environment variable Admin__Pin).");

builder.Services.AddDbContext<AppDb>(o =>
    o.UseSqlite(builder.Configuration.GetConnectionString("Db") ?? "Data Source=tahadi.db"));
builder.Services.AddSignalR();
builder.Services.AddProblemDetails();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    db.Database.EnsureCreated();
    await db.CompetitionAsync();
    await db.SaveChangesAsync();
}

app.UseExceptionHandler();
app.UseCors();
// The built Angular app (web/dist/web/browser) is copied to wwwroot for production.
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapCompetitionApi();
app.MapHub<CompetitionHub>("/hubs/competition");
app.MapFallbackToFile("index.html");

app.Run();

public partial class Program;
