using System.Text;

namespace CodeHack.Runner;

internal sealed class OutputLimitException : Exception;

/// <summary>Collects program output and stops a program that prints without end.</summary>
internal sealed class LimitedWriter : StringWriter
{
    private const int MaxLength = 100_000;

    public LimitedWriter() => NewLine = "\n";

    public override Encoding Encoding => Encoding.UTF8;

    public override void Write(char value)
    {
        Reserve(1);
        base.Write(value);
    }

    public override void Write(char[] buffer, int index, int count)
    {
        Reserve(count);
        base.Write(buffer, index, count);
    }

    public override void Write(ReadOnlySpan<char> buffer)
    {
        Reserve(buffer.Length);
        base.Write(buffer);
    }

    public override void Write(string? value)
    {
        Reserve(value?.Length ?? 0);
        base.Write(value);
    }

    private void Reserve(int count)
    {
        if (GetStringBuilder().Length + count > MaxLength) throw new OutputLimitException();
    }
}
