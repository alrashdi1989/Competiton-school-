namespace Tahadi.Api.Domain;

public record Result(int Correct, int Total, long TimeMs);

public record SchoolRow(Guid Id, string Name, bool L1Done, bool L2Done, bool Qualified, Result? L1, Result? L2);

/// <summary>What everyone sees. Scores stay hidden until the organizer announces them.</summary>
public record StateDto(int Phase, int L1Total, int L2Total, int QualifiedCount, IReadOnlyList<SchoolRow> Schools);

public record MeDto(Guid Id, string Name, bool Qualified, Result? L1, Result? L2, int? InProgressLevel);

public record QuestionDto(int Level, int Index, int Total, string Difficulty, string Text, string[] Options,
    bool RtlOptions, long TotalElapsedMs, long QuestionElapsedMs);

public record AnswerResponse(bool Finished, QuestionDto? Next, Result? Result);

public record RegisterRequest(string? Name);
public record RegisterResponse(Guid Id, string Name, string Token);
public record AnswerRequest(int Index, int Choice);
public record PinRequest(string? Pin);
