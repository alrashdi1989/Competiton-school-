using Microsoft.AspNetCore.Hosting;
using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Tahadi.Api.Domain;

namespace Tahadi.Tests;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    readonly string _db = Path.Combine(Path.GetTempPath(), $"tahadi-test-{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        // UseSetting values reach Program's configuration before it reads them.
        builder.UseSetting("Admin:Pin", "9999");
        builder.UseSetting("ConnectionStrings:Db", $"Data Source={_db}");
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        File.Delete(_db);
    }
}

public class CompetitionFlowTests : IDisposable
{
    readonly ApiFactory _f = new();
    public void Dispose() => _f.Dispose();

    HttpClient Admin()
    {
        var c = _f.CreateClient();
        c.DefaultRequestHeaders.Add("X-Admin-Pin", "9999");
        return c;
    }

    async Task<HttpClient> Register(string name)
    {
        var c = _f.CreateClient();
        var r = await c.PostAsJsonAsync("/api/schools", new RegisterRequest(name));
        r.EnsureSuccessStatusCode();
        var reg = (await r.Content.ReadFromJsonAsync<RegisterResponse>())!;
        c.DefaultRequestHeaders.Add("X-School-Token", reg.Token);
        return c;
    }

    /// <summary>Answers every question; the first <paramref name="right"/> are correct.</summary>
    static async Task<Result> Play(HttpClient c, int level, int right)
    {
        var r = await c.PostAsync($"/api/quiz/{level}/start", null);
        r.EnsureSuccessStatusCode();
        var q = (await r.Content.ReadFromJsonAsync<QuestionDto>())!;
        var keys = QuestionBank.ForLevel(level);
        while (true)
        {
            var key = keys[q.Index].Answer;
            var choice = q.Index < right ? key : (key + 1) % 4;
            var a = (await (await c.PostAsJsonAsync($"/api/quiz/{level}/answer", new AnswerRequest(q.Index, choice)))
                .Content.ReadFromJsonAsync<AnswerResponse>())!;
            if (a.Finished) return a.Result!;
            q = a.Next!;
        }
    }

    [Fact]
    public async Task Full_competition_qualifies_top_three_and_announces_winners()
    {
        var a = await Register("مدرسة أ");
        var b = await Register("مدرسة ب");
        var c = await Register("مدرسة ج");
        var d = await Register("مدرسة د");

        Assert.Equal(9, (await Play(a, 1, 9)).Correct);
        Assert.Equal(4, (await Play(b, 1, 4)).Correct);
        Assert.Equal(7, (await Play(c, 1, 7)).Correct);
        Assert.Equal(2, (await Play(d, 1, 2)).Correct);

        // Before the announcement nobody but the organizer sees scores.
        var pub = (await _f.CreateClient().GetFromJsonAsync<StateDto>("/api/state"))!;
        Assert.All(pub.Schools, s => Assert.Null(s.L1));

        var admin = Admin();
        (await admin.PostAsync("/api/admin/qualify", null)).EnsureSuccessStatusCode();

        pub = (await _f.CreateClient().GetFromJsonAsync<StateDto>("/api/state"))!;
        Assert.Equal(2, pub.Phase);
        Assert.Equal(["مدرسة أ", "مدرسة ب", "مدرسة ج"], pub.Schools.Where(s => s.Qualified).Select(s => s.Name).Order());

        // A school that did not qualify cannot play level 2.
        Assert.Equal(HttpStatusCode.Forbidden, (await d.PostAsync("/api/quiz/2/start", null)).StatusCode);

        await Play(a, 2, 3);
        await Play(b, 2, 5);
        await Play(c, 2, 4);
        (await admin.PostAsync("/api/admin/announce", null)).EnsureSuccessStatusCode();

        pub = (await _f.CreateClient().GetFromJsonAsync<StateDto>("/api/state"))!;
        Assert.Equal(3, pub.Phase);
        Assert.Equal(5, pub.Schools.Single(s => s.Name == "مدرسة ب").L2!.Correct);
    }

    [Fact]
    public async Task Answers_are_never_sent_and_a_repeated_submit_counts_once()
    {
        var a = await Register("مدرسة");
        var json = await (await a.PostAsync("/api/quiz/1/start", null)).Content.ReadAsStringAsync();
        Assert.DoesNotContain("answer", json, StringComparison.OrdinalIgnoreCase);

        var right = new AnswerRequest(0, QuestionBank.ForLevel(1)[0].Answer);
        await a.PostAsJsonAsync("/api/quiz/1/answer", right);
        var again = (await (await a.PostAsJsonAsync("/api/quiz/1/answer", right)).Content.ReadFromJsonAsync<AnswerResponse>())!;
        Assert.Equal(1, again.Next!.Index);   // still on question 2, not skipped ahead

        // Resuming returns the current question rather than restarting.
        var resumed = (await (await a.PostAsync("/api/quiz/1/start", null)).Content.ReadFromJsonAsync<QuestionDto>())!;
        Assert.Equal(1, resumed.Index);
    }

    [Fact]
    public async Task Organizer_endpoints_need_the_pin_and_names_are_unique()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _f.CreateClient().PostAsync("/api/admin/reset", null)).StatusCode);
        var wrong = _f.CreateClient();
        wrong.DefaultRequestHeaders.Add("X-Admin-Pin", "0000");
        Assert.Equal(HttpStatusCode.Unauthorized, (await wrong.GetAsync("/api/admin/state")).StatusCode);

        await Register("مدرسة النور");
        var dup = await _f.CreateClient().PostAsJsonAsync("/api/schools", new RegisterRequest("مدرسة النور"));
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);

        // Fewer than three finished schools: no qualification yet.
        Assert.Equal(HttpStatusCode.Conflict, (await Admin().PostAsync("/api/admin/qualify", null)).StatusCode);
    }

    [Fact]
    public async Task Ties_go_to_the_faster_school()
    {
        var slow = new School { Name = "slow", CreatedAt = DateTime.UtcNow, Attempts = [new() { Level = 1, Correct = 8, TotalMs = 9000, FinishedAt = DateTime.UtcNow }] };
        var fast = new School { Name = "fast", CreatedAt = DateTime.UtcNow, Attempts = [new() { Level = 1, Correct = 8, TotalMs = 5000, FinishedAt = DateTime.UtcNow }] };
        var best = new School { Name = "best", CreatedAt = DateTime.UtcNow, Attempts = [new() { Level = 1, Correct = 10, TotalMs = 99000, FinishedAt = DateTime.UtcNow }] };
        var none = new School { Name = "none", CreatedAt = DateTime.UtcNow };
        Assert.Equal(["best", "fast", "slow"], Tahadi.Api.CompetitionApi.Rank([slow, fast, best, none], 1).Select(s => s.Name));
    }
}
