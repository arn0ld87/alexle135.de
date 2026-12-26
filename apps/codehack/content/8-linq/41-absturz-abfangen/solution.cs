int LiesPort(string text)
{
    if (!int.TryParse(text, out int port))
    {
        throw new PortException("Keine Zahl");
    }
    if (port < 1 || port > 65535)
    {
        throw new PortException("Außerhalb");
    }
    return port;
}

string Pruefe(string text)
{
    try
    {
        int port = LiesPort(text);
        return $"Port {port} ist gültig";
    }
    catch (PortException e)
    {
        return $"Fehler: {e.Message}";
    }
}

class PortException : Exception
{
    public PortException(string grund) : base(grund)
    {
    }
}
