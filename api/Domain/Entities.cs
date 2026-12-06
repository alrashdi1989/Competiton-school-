namespace Tahadi.Api.Domain;

public class Competition
{
    public int Id { get; set; }
    /// <summary>1 = registration + level 1, 2 = finalists announced + level 2, 3 = winners announced.</summary>
    public int Phase { get; set; } = 1;
}

public class School
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    /// <summary>Secret handed to the school's device at registration; sent back as X-School-Token.</summary>
    public string Token { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public bool Qualified { get; set; }
    public List<Attempt> Attempts { get; set; } = [];

    public Attempt? Finished(int level) => Attempts.FirstOrDefault(a => a.Level == level && a.FinishedAt != null);
}

/// <summary>A school's run through one level. Timing is measured on the server.</summary>
public class Attempt
{
    public int Id { get; set; }
    public Guid SchoolId { get; set; }
    public int Level { get; set; }
    /// <summary>Index of the question being answered now (0-based).</summary>
    public int Index { get; set; }
    public int Correct { get; set; }
    public long TotalMs { get; set; }
    public DateTime QuestionShownAt { get; set; }
    public DateTime? FinishedAt { get; set; }
}
