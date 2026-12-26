using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;
using CodeHack.Runner;

[assembly: SupportedOSPlatform("browser")]

return;

public static partial class Bridge
{
    private static PlayerProgram? _program;

    [JSExport]
    internal static string Compile(string code, string requiredSyntaxJson)
    {
        var required = JsonSerializer.Deserialize(requiredSyntaxJson, RunnerJson.Default.StringArray)!;
        (_program, var result) = PlayerProgram.Compile(code, required);
        return JsonSerializer.Serialize(result, RunnerJson.Default.CompileResult);
    }

    [JSExport]
    internal static string Run(string testJson, int limitMs)
    {
        var test = JsonSerializer.Deserialize(testJson, RunnerJson.Default.TestCase)!;
        return JsonSerializer.Serialize(_program!.Run(test, limitMs), RunnerJson.Default.RunResult);
    }
}
