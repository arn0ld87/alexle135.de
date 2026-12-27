using System.Text.Json.Serialization;

namespace CodeHack.Runner;

/// <summary>One test case. All parts are optional and can be combined.</summary>
/// <param name="Stdin">Text the program reads with Console.ReadLine.</param>
/// <param name="Expected">Expected output. Line endings and trailing whitespace are ignored.</param>
/// <param name="Given">Replaces the initial value of a variable: name to C# expression.</param>
/// <param name="Probe">C# statements that run instead of the player's own statements and call their methods or types.</param>
public sealed record TestCase(
    string Expected,
    string? Stdin = null,
    Dictionary<string, string>? Given = null,
    string? Probe = null);

public sealed record Diagnostic(string Id, string Message, int Line, int Column, int EndLine, int EndColumn);

/// <param name="MissingSyntax">Required syntax kinds that the code does not contain. "A|B" asks for one of both.</param>
public sealed record CompileResult(bool Ok, Diagnostic[] Diagnostics, string[] MissingSyntax);

/// <param name="Error">Exception type, or TimeLimit, StackLimit, OutputLimit, GivenMissing (message: the variable) or HarnessCompile when the test cannot bind to the code.</param>
public sealed record RunResult(bool Passed, string Output, string? Error, string? ErrorMessage, int? ErrorLine);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(TestCase))]
[JsonSerializable(typeof(CompileResult))]
[JsonSerializable(typeof(RunResult))]
[JsonSerializable(typeof(string[]))]
public sealed partial class RunnerJson : JsonSerializerContext;
