using System.Reflection;
using System.Runtime.Loader;
using __CodeHack;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace CodeHack.Runner;

/// <summary>Compiles the player's code once and runs any number of test cases against it.</summary>
public sealed class PlayerProgram
{
    private static readonly CSharpParseOptions ParseOptions = new(LanguageVersion.CSharp14);

    private static readonly SyntaxTree GlobalUsings = CSharpSyntaxTree.ParseText(
        "global using System; global using System.Collections.Generic; global using System.Linq;", ParseOptions);

    private static readonly MetadataReference[] References = LoadReferences();

    private readonly CompilationUnitSyntax _root;
    private readonly CompilationUnitSyntax _guarded;
    private readonly byte[]? _image;

    private PlayerProgram(CompilationUnitSyntax root, CompilationUnitSyntax guarded, byte[]? image)
    {
        _root = root;
        _guarded = guarded;
        _image = image;
    }

    public static (PlayerProgram Program, CompileResult Result) Compile(string code, IReadOnlyList<string> requiredSyntax)
    {
        var root = WithStatement(CSharpSyntaxTree.ParseText(code, ParseOptions).GetCompilationUnitRoot());
        var guarded = Instrumenter.Instrument(root);
        var (image, errors) = EmitGuarded(root, guarded);
        var kinds = root.DescendantNodes().Select(node => node.Kind().ToString()).ToHashSet();
        var missing = requiredSyntax.Where(kind => !kind.Split('|').Any(kinds.Contains)).ToArray();
        return (new PlayerProgram(root, guarded, image), new CompileResult(errors.Length == 0, errors, missing));
    }

    /// <param name="limitMs">Time after which loops and method calls in the player's code stop.</param>
    public RunResult Run(TestCase test, int limitMs = 5000)
    {
        var image = _image;
        foreach (var name in test.Given?.Keys ?? Enumerable.Empty<string>())
            if (FindVariable(_root, name) is null)
                return new RunResult(false, "", "GivenMissing", name, null);

        if (test.Given is not null || test.Probe is not null)
        {
            (image, var errors) = EmitGuarded(ApplyTest(_root, test), ApplyTest(_guarded, test));
            if (image is null)
                return new RunResult(false, "", "HarnessCompile", errors[0].Message, null);
        }

        if (image is null)
            throw new InvalidOperationException("Run needs code that compiles.");
        return Execute(image, test, limitMs);
    }

    /// <summary>
    /// Compiles the guarded code. If that fails, the original decides: it delivers the errors with exact columns,
    /// or, should the guard itself not fit some rare code, runs unguarded with the worker's time limit as backup.
    /// </summary>
    private static (byte[]? Image, Diagnostic[] Errors) EmitGuarded(CompilationUnitSyntax original, CompilationUnitSyntax guarded)
    {
        var (image, _) = Emit(CSharpSyntaxTree.Create(guarded, ParseOptions));
        return image is null ? Emit(CSharpSyntaxTree.Create(original, ParseOptions)) : (image, []);
    }

    private static VariableDeclaratorSyntax? FindVariable(CompilationUnitSyntax root, string name) =>
        root.DescendantNodes().OfType<VariableDeclaratorSyntax>()
            .FirstOrDefault(v => v.Identifier.ValueText == name && v.Initializer is not null);

    /// <summary>
    /// C# rejects a program without any statement. Code that only declares types is fine here, because tests call it.
    /// The added statement has no text, so all positions stay the same.
    /// </summary>
    private static CompilationUnitSyntax WithStatement(CompilationUnitSyntax root)
    {
        if (root.Members.Any(member => member is GlobalStatementSyntax or BaseNamespaceDeclarationSyntax)) return root;
        var nothing = SyntaxFactory.EmptyStatement(SyntaxFactory.MissingToken(SyntaxKind.SemicolonToken));
        return root.WithMembers(root.Members.Insert(0, SyntaxFactory.GlobalStatement(nothing)));
    }

    private static CompilationUnitSyntax ApplyTest(CompilationUnitSyntax root, TestCase test)
    {
        foreach (var (name, expression) in test.Given ?? [])
        {
            var target = FindVariable(root, name)!;
            var value = SyntaxFactory.ParseExpression(expression);
            root = root.ReplaceNode(target.Initializer!.Value, value.WithTriviaFrom(target.Initializer.Value));
        }

        if (test.Probe is null) return root;

        var helpers = root.Members.Where(m => m is GlobalStatementSyntax { Statement: LocalFunctionStatementSyntax });
        var types = root.Members.Where(m => m is not GlobalStatementSyntax);
        var probe = SyntaxFactory.ParseCompilationUnit(test.Probe + "\n", options: ParseOptions).Members;
        return root.WithMembers(SyntaxFactory.List(probe.Concat(helpers).Concat(types)));
    }

    private static (byte[]? Image, Diagnostic[] Errors) Emit(SyntaxTree tree)
    {
        var compilation = CSharpCompilation.Create(
            "Player",
            [GlobalUsings, tree],
            References,
            new CSharpCompilationOptions(OutputKind.ConsoleApplication, concurrentBuild: false));
        using var assembly = new MemoryStream();
        var result = compilation.Emit(assembly);
        if (result.Success) return (assembly.ToArray(), []);

        var errors = result.Diagnostics
            // CS8937 is about the empty statement from WithStatement and means nothing to the player.
            .Where(d => d.Severity == DiagnosticSeverity.Error && d.Id != "CS8937")
            .OrderBy(d => d.Location.SourceSpan.Start)
            .Select(ToDiagnostic)
            .ToArray();
        return (null, errors);
    }

    private static Diagnostic ToDiagnostic(Microsoft.CodeAnalysis.Diagnostic d)
    {
        var span = d.Location.GetLineSpan();
        return new Diagnostic(d.Id, d.GetMessage(),
            span.StartLinePosition.Line + 1, span.StartLinePosition.Character + 1,
            span.EndLinePosition.Line + 1, span.EndLinePosition.Character + 1);
    }

    private static RunResult Execute(byte[] image, TestCase test, int limitMs)
    {
        // A new load context per run gives every test fresh static fields.
        var assembly = new AssemblyLoadContext(null).LoadFromStream(new MemoryStream(image));
        var entry = assembly.EntryPoint!;
        var output = new LimitedWriter();
        Console.SetIn(new StringReader(test.Stdin ?? ""));
        Console.SetOut(output);
        Guard.Reset(limitMs);
        try
        {
            entry.Invoke(null, entry.GetParameters().Length == 0 ? null : [Array.Empty<string>()]);
            var text = output.ToString();
            return new RunResult(Normalize(text) == Normalize(test.Expected), text, null, null, null);
        }
        catch (TargetInvocationException e)
        {
            var inner = e.InnerException!;
            var (error, message) = inner switch
            {
                OutputLimitException => ("OutputLimit", null),
                GuardStop => (inner.Message, null),
                _ => (inner.GetType().Name, inner.Message),
            };
            return new RunResult(false, output.ToString(), error, message, Guard.Line > 0 ? Guard.Line : null);
        }
        finally
        {
            // The browser has no console to restore, reading Console.In would throw.
            Console.SetIn(TextReader.Null);
            Console.SetOut(TextWriter.Null);
        }
    }

    internal static string Normalize(string text) =>
        string.Join('\n', text.ReplaceLineEndings("\n").Split('\n').Select(line => line.TrimEnd())).TrimEnd('\n');

    private static MetadataReference[] LoadReferences()
    {
        var self = typeof(PlayerProgram).Assembly;
        return self.GetManifestResourceNames()
            .Where(name => name.StartsWith("ref/", StringComparison.Ordinal))
            .Select(name => (MetadataReference)MetadataReference.CreateFromStream(self.GetManifestResourceStream(name)!))
            .ToArray();
    }
}
