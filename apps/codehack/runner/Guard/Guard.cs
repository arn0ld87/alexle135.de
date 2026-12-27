using System;
using System.Runtime.CompilerServices;

namespace __CodeHack;

/// <summary>
/// Called from the player's compiled code. Loops touch the fields directly, because calls are slow in the
/// interpreter. The fields have no initial values: those would add a check to every access.
/// </summary>
public static class Guard
{
    public static int Line;
    public static int Ticks;
    private static long _deadline;

    public static void Reset(int limitMs)
    {
        Line = 0;
        Ticks = 0;
        _deadline = Environment.TickCount64 + limitMs;
    }

    public static void Check()
    {
        if (Environment.TickCount64 > _deadline) throw new GuardStop("TimeLimit");
    }

    public static bool Enter()
    {
        if ((++Ticks & 1023) == 0) Check();
        if (!RuntimeHelpers.TryEnsureSufficientExecutionStack()) throw new GuardStop("StackLimit");
        return true;
    }
}

public sealed class GuardStop(string reason) : Exception(reason);
