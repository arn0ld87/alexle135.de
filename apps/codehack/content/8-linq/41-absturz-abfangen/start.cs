int LiesPort(string text)
{
    // Wirf eine PortException, wenn etwas nicht stimmt.
    return int.Parse(text);
}

string Pruefe(string text)
{
    // Fang die PortException hier ab.
    return $"Port {LiesPort(text)} ist gültig";
}

class PortException : Exception
{
    public PortException(string grund) : base(grund)
    {
    }
}
