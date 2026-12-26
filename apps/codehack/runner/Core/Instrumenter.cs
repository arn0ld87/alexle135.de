using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace CodeHack.Runner;

/// <summary>
/// Adds two things to the player's code: the current line before every statement, so a crash can name it,
/// and a guard in loops and methods that ends endless loops and recursion without restarting the worker.
/// </summary>
internal sealed class Instrumenter : CSharpSyntaxRewriter
{
    private static readonly StatementSyntax LoopCheck = SyntaxFactory.ParseStatement(
        "if ((++global::__CodeHack.Guard.Ticks & 1023) == 0) global::__CodeHack.Guard.Check();");

    private static readonly ExpressionSyntax Enter = SyntaxFactory.ParseExpression("global::__CodeHack.Guard.Enter()");
    private static readonly StatementSyntax EnterCall = SyntaxFactory.ExpressionStatement(Enter);
    private static readonly ExpressionSyntax CurrentLine = SyntaxFactory.ParseExpression("global::__CodeHack.Guard.Line");
    private static readonly ExpressionSyntax Never = SyntaxFactory.ParseExpression("throw null!");

    public static CompilationUnitSyntax Instrument(CompilationUnitSyntax root)
    {
        var instrumenter = new Instrumenter();
        var members = new List<MemberDeclarationSyntax>();
        foreach (var member in root.Members)
        {
            if (member is GlobalStatementSyntax { Statement: not LocalFunctionStatementSyntax } statement)
                members.Add(SyntaxFactory.GlobalStatement(MarkLine(statement)));
            members.Add((MemberDeclarationSyntax)instrumenter.Visit(member));
        }

        return root.WithMembers(SyntaxFactory.List(members));
    }

    public override SyntaxNode VisitBlock(BlockSyntax node) => node.WithStatements(Trace(node.Statements));

    public override SyntaxNode VisitSwitchSection(SwitchSectionSyntax node) => node.WithStatements(Trace(node.Statements));

    public override SyntaxNode? VisitForStatement(ForStatementSyntax node) =>
        base.VisitForStatement(node) is ForStatementSyntax loop ? loop.WithStatement(Prepend(LoopCheck, loop.Statement)) : null;

    public override SyntaxNode? VisitForEachStatement(ForEachStatementSyntax node) =>
        base.VisitForEachStatement(node) is ForEachStatementSyntax loop ? loop.WithStatement(Prepend(LoopCheck, loop.Statement)) : null;

    public override SyntaxNode? VisitWhileStatement(WhileStatementSyntax node) =>
        base.VisitWhileStatement(node) is WhileStatementSyntax loop ? loop.WithStatement(Prepend(LoopCheck, loop.Statement)) : null;

    public override SyntaxNode? VisitDoStatement(DoStatementSyntax node) =>
        base.VisitDoStatement(node) is DoStatementSyntax loop ? loop.WithStatement(Prepend(LoopCheck, loop.Statement)) : null;

    public override SyntaxNode? VisitMethodDeclaration(MethodDeclarationSyntax node)
    {
        var method = (MethodDeclarationSyntax)base.VisitMethodDeclaration(node)!;
        return method
            .WithBody(method.Body is null ? null : (BlockSyntax)Prepend(EnterCall, method.Body))
            .WithExpressionBody(GuardExpression(method.ExpressionBody, method.ReturnType));
    }

    public override SyntaxNode? VisitLocalFunctionStatement(LocalFunctionStatementSyntax node)
    {
        var function = (LocalFunctionStatementSyntax)base.VisitLocalFunctionStatement(node)!;
        return function
            .WithBody(function.Body is null ? null : (BlockSyntax)Prepend(EnterCall, function.Body))
            .WithExpressionBody(GuardExpression(function.ExpressionBody, function.ReturnType));
    }

    private static ArrowExpressionClauseSyntax? GuardExpression(ArrowExpressionClauseSyntax? arrow, TypeSyntax returnType)
    {
        if (arrow is null || returnType is RefTypeSyntax || arrow.Expression is ThrowExpressionSyntax
            || returnType is PredefinedTypeSyntax { Keyword.RawKind: (int)SyntaxKind.VoidKeyword }) return arrow;
        // Adds no line break, so line numbers stay correct.
        var guarded = SyntaxFactory.ConditionalExpression(
            Enter,
            SyntaxFactory.ParenthesizedExpression(arrow.Expression.WithoutTrailingTrivia()),
            Never);
        return arrow.WithExpression(guarded);
    }

    private static StatementSyntax Prepend(StatementSyntax call, StatementSyntax body) =>
        body is BlockSyntax block
            ? block.WithStatements(block.Statements.Insert(0, call))
            : SyntaxFactory.Block(call, body);

    private SyntaxList<StatementSyntax> Trace(SyntaxList<StatementSyntax> statements) =>
        SyntaxFactory.List(statements.SelectMany(IEnumerable<StatementSyntax> (statement) =>
            statement is LocalFunctionStatementSyntax
                ? [(StatementSyntax)Visit(statement)]
                : [MarkLine(statement), (StatementSyntax)Visit(statement)]));

    private static StatementSyntax MarkLine(SyntaxNode statement)
    {
        var line = statement.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
        return SyntaxFactory.ExpressionStatement(SyntaxFactory.AssignmentExpression(
            SyntaxKind.SimpleAssignmentExpression,
            CurrentLine,
            SyntaxFactory.LiteralExpression(SyntaxKind.NumericLiteralExpression, SyntaxFactory.Literal(line))));
    }
}
