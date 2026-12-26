int LiesPort(string text)
{
    if (int.TryParse(text, out int port))
    {
        return port;
    }
    return -1;
}
