using Microsoft.EntityFrameworkCore;
using Tahadi.Api;
using Tahadi.Api.Data;

var builder = WebApplication.CreateBuilder(args);

if (string.IsNullOrWhiteSpace(builder.Configuration["Admin:Pin"]))
    throw new InvalidOperationException("لم يُحدَّد الرقم السري للمنظم. اضبط المتغير Admin__Pin (Admin:Pin) ثم أعد التشغيل.");

var dbConnection = builder.Configuration.GetConnectionString("Db") ?? "Data Source=tahadi.db";
// A relative path is relative to the app folder (on IIS the working directory is elsewhere),
// and the folder must exist before SQLite can create the file.
var dbFile = new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder(dbConnection);
if (!string.IsNullOrEmpty(dbFile.DataSource) && dbFile.DataSource != ":memory:")
{
    dbFile.DataSource = Path.GetFullPath(dbFile.DataSource, builder.Environment.ContentRootPath);
    Directory.CreateDirectory(Path.GetDirectoryName(dbFile.DataSource)!);
    dbConnection = dbFile.ToString();
}
builder.Services.AddDbContext<AppDb>(o => o.UseSqlite(dbConnection));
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
