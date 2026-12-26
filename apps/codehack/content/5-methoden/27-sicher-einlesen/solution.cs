int LiesPort(string text)
{
    if (int.TryParse(text, out int port) && port >= 1 && port <= 65535)
    {
        return port;
    }
    return -1;
}
