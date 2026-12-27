int LiesPort(string text)
{
    int port = int.Parse(text);
    if (port >= 1 && port <= 65535)
    {
        return port;
    }
    return -1;
}
