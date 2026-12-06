using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Tahadi.Api.Data;
using Tahadi.Api.Domain;

namespace Tahadi.Api;

/// <summary>Clients only listen for "changed" and then re-read the state.</summary>
public class CompetitionHub : Hub;

public static class CompetitionApi
{
    const string SchoolHeader = "X-School-Token", AdminHeader = "X-Admin-Pin";

    public static void MapCompetitionApi(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        // ── public ──
        api.MapGet("/state", async (AppDb db) => Results.Ok(await StateAsync(db, admin: false)));

        api.MapPost("/schools", async (RegisterRequest req, AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            var name = (req.Name ?? "").Trim();
            if (name.Length is 0 or > 60) return Problem("اكتب اسم المدرسة (حتى ٦٠ حرفًا).");
            if ((await db.CompetitionAsync()).Phase != 1) return Problem("انتهى التسجيل.", 409);
            if (await db.Schools.AnyAsync(s => s.Name == name)) return Problem("هذا الاسم مسجّل مسبقًا.", 409);
            var school = new School
            {
                Id = Guid.NewGuid(), Name = name, CreatedAt = DateTime.UtcNow,
                Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)),
            };
            db.Schools.Add(school);
            await db.SaveChangesAsync();
            await Changed(hub);
            return Results.Ok(new RegisterResponse(school.Id, school.Name, school.Token));
        });

        // ── a school, identified by its token ──
        api.MapGet("/me", async (HttpRequest http, AppDb db) =>
            await SchoolAsync(http, db) is { } s ? Results.Ok(Me(s)) : Results.Unauthorized());

        api.MapPost("/quiz/{level:int}/start", async (int level, HttpRequest http, AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            if (await SchoolAsync(http, db) is not { } s) return Results.Unauthorized();
            if (level is not (1 or 2)) return Results.NotFound();
            var phase = (await db.CompetitionAsync()).Phase;
            if (level == 1 && phase != 1) return Problem("انتهى وقت المستوى الأول.", 409);
            if (level == 2 && (phase != 2 || !s.Qualified)) return Problem("المستوى الثاني للمدارس المتأهلة فقط.", 403);

            var a = s.Attempts.FirstOrDefault(x => x.Level == level);
            if (a?.FinishedAt != null) return Problem("أنهت مدرستكم هذا المستوى.", 409);
            if (a == null)
            {
                a = new Attempt { SchoolId = s.Id, Level = level, QuestionShownAt = DateTime.UtcNow };
                db.Attempts.Add(a);
                await db.SaveChangesAsync();
                await Changed(hub);
            }
            // Resuming (page reloaded) keeps the clock running: the time is not reset.
            return Results.Ok(QuestionFor(a));
        });

        api.MapPost("/quiz/{level:int}/answer", async (int level, AnswerRequest req, HttpRequest http, AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            if (await SchoolAsync(http, db) is not { } s) return Results.Unauthorized();
            var a = s.Attempts.FirstOrDefault(x => x.Level == level);
            if (a == null || a.FinishedAt != null) return Problem("لا يوجد سؤال بانتظار الإجابة.", 409);
            // A repeated submit (double click, retry after a lost response) must not count twice.
            if (req.Index != a.Index) return Results.Ok(Progress(a));
            var qs = QuestionBank.ForLevel(level);
            if (req.Choice < 0 || req.Choice >= qs[a.Index].Options.Length) return Problem("اختر إجابة.");

            var now = DateTime.UtcNow;
            a.TotalMs += (long)(now - a.QuestionShownAt).TotalMilliseconds;
            if (req.Choice == qs[a.Index].Answer) a.Correct++;
            a.Index++;
            a.QuestionShownAt = now;
            if (a.Index >= qs.Length) a.FinishedAt = now;
            await db.SaveChangesAsync();
            if (a.FinishedAt != null) await Changed(hub);
            return Results.Ok(Progress(a));
        });

        // ── organizer, identified by the PIN ──
        var admin = api.MapGroup("/admin").AddEndpointFilter(async (ctx, next) =>
            IsAdmin(ctx.HttpContext) ? await next(ctx) : Results.Unauthorized());

        admin.MapPost("/login", () => Results.NoContent());
        admin.MapGet("/state", async (AppDb db) => Results.Ok(await StateAsync(db, admin: true)));

        admin.MapDelete("/schools/{id:guid}", async (Guid id, AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            var s = await db.Schools.Include(x => x.Attempts).FirstOrDefaultAsync(x => x.Id == id);
            if (s == null) return Results.NotFound();
            if ((await db.CompetitionAsync()).Phase != 1) return Problem("لا يمكن حذف مدرسة بعد إعلان المتأهلين.", 409);
            db.Schools.Remove(s);
            await db.SaveChangesAsync();
            await Changed(hub);
            return Results.NoContent();
        });

        admin.MapPost("/qualify", async (AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            var comp = await db.CompetitionAsync();
            if (comp.Phase != 1) return Problem("تم إعلان المتأهلين مسبقًا.", 409);
            var schools = await db.Schools.Include(s => s.Attempts).ToListAsync();
            var ranked = Rank(schools, 1);
            if (ranked.Count < QuestionBank.QualifiedCount)
                return Problem($"يجب أن تُنهي {QuestionBank.QualifiedCount} مدارس على الأقل المستوى الأول.", 409);
            foreach (var s in ranked.Take(QuestionBank.QualifiedCount)) s.Qualified = true;
            comp.Phase = 2;
            await db.SaveChangesAsync();
            await Changed(hub);
            return Results.NoContent();
        });

        admin.MapPost("/announce", async (AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            var comp = await db.CompetitionAsync();
            if (comp.Phase != 2) return Problem("أعلن المتأهلين أولًا.", 409);
            if (!await db.Attempts.AnyAsync(a => a.Level == 2 && a.FinishedAt != null))
                return Problem("لم تُنهِ أي مدرسة المستوى الثاني بعد.", 409);
            comp.Phase = 3;
            await db.SaveChangesAsync();
            await Changed(hub);
            return Results.NoContent();
        });

        admin.MapPost("/reset", async (AppDb db, IHubContext<CompetitionHub> hub) =>
        {
            await db.Attempts.ExecuteDeleteAsync();
            await db.Schools.ExecuteDeleteAsync();
            (await db.CompetitionAsync()).Phase = 1;
            await db.SaveChangesAsync();
            await Changed(hub);
            return Results.NoContent();
        });
    }

    /// <summary>Most correct answers first; ties go to the faster school, then the earlier registration.</summary>
    public static List<School> Rank(IEnumerable<School> schools, int level) => schools
        .Where(s => s.Finished(level) != null)
        .OrderByDescending(s => s.Finished(level)!.Correct)
        .ThenBy(s => s.Finished(level)!.TotalMs)
        .ThenBy(s => s.CreatedAt)
        .ToList();

    static async Task<StateDto> StateAsync(AppDb db, bool admin)
    {
        var phase = (await db.CompetitionAsync()).Phase;
        var schools = await db.Schools.AsNoTracking().Include(s => s.Attempts).OrderBy(s => s.CreatedAt).ToListAsync();
        // Everyone sees level-1 scores once finalists are announced, level-2 scores once winners are.
        var rows = schools.Select(s => new SchoolRow(s.Id, s.Name,
            s.Finished(1) != null, s.Finished(2) != null, s.Qualified,
            admin || phase >= 2 ? ResultOf(s, 1) : null,
            admin || phase >= 3 ? ResultOf(s, 2) : null)).ToList();
        return new StateDto(phase, QuestionBank.Count(1), QuestionBank.Count(2), QuestionBank.QualifiedCount, rows);
    }

    static Result? ResultOf(School s, int level) =>
        s.Finished(level) is { } a ? new Result(a.Correct, QuestionBank.Count(level), a.TotalMs) : null;

    static MeDto Me(School s) => new(s.Id, s.Name, s.Qualified, ResultOf(s, 1), ResultOf(s, 2),
        s.Attempts.FirstOrDefault(a => a.FinishedAt == null)?.Level);

    static QuestionDto QuestionFor(Attempt a)
    {
        var qs = QuestionBank.ForLevel(a.Level);
        var q = qs[a.Index];
        var shown = (long)(DateTime.UtcNow - a.QuestionShownAt).TotalMilliseconds;
        return new QuestionDto(a.Level, a.Index, qs.Length, q.Difficulty, q.Text, q.Options, q.RtlOptions, a.TotalMs + shown, shown);
    }

    static AnswerResponse Progress(Attempt a) => a.FinishedAt != null
        ? new AnswerResponse(true, null, new Result(a.Correct, QuestionBank.Count(a.Level), a.TotalMs))
        : new AnswerResponse(false, QuestionFor(a), null);

    static async Task<School?> SchoolAsync(HttpRequest http, AppDb db)
    {
        var token = http.Headers[SchoolHeader].ToString();
        return token.Length == 0 ? null : await db.Schools.Include(s => s.Attempts).FirstOrDefaultAsync(s => s.Token == token);
    }

    static bool IsAdmin(HttpContext http)
    {
        var expected = http.RequestServices.GetRequiredService<IConfiguration>()["Admin:Pin"] ?? "";
        var given = http.Request.Headers[AdminHeader].ToString();
        return expected.Length > 0 && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(given), Encoding.UTF8.GetBytes(expected));
    }

    static IResult Problem(string detail, int status = 400) => Results.Problem(detail: detail, statusCode: status);

    static Task Changed(IHubContext<CompetitionHub> hub) => hub.Clients.All.SendAsync("changed");
}
