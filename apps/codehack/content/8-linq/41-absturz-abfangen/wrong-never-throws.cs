int LiesPort(string text)
{
    try
    {
        return int.Parse(text);
    }
    catch (Exception)
    {
        return -1;
    }
}

string Pruefe(string text)
{
    int port = LiesPort(text);
    if (port == -1) return "Fehler: Keine Zahl";
    if (port < 1 || port > 65535) return "Fehler: Außerhalb";
    return $"Port {port} ist gültig";
}

class PortException : Exception
{
    public PortException(string grund) : base(grund) { }
}
