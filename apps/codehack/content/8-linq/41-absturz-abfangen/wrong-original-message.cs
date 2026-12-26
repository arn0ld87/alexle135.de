int LiesPort(string text)
{
    return int.Parse(text);
}

string Pruefe(string text)
{
    try
    {
        return $"Port {LiesPort(text)} ist gültig";
    }
    catch (Exception e)
    {
        return $"Fehler: {e.Message}";
    }
}

class PortException : Exception
{
    public PortException(string grund) : base(grund) { }
}
