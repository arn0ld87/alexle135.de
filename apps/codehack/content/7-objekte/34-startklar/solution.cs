class Dienst
{
    public string Name { get; set; }
    public int Port { get; set; }
    public bool Laeuft { get; set; }

    public Dienst(string name, int port)
    {
        Name = name;
        Port = port;
        Laeuft = false;
    }

    public void Starte()
    {
        Laeuft = true;
    }

    public void Stoppe()
    {
        Laeuft = false;
    }

    public string Status()
    {
        if (Laeuft)
        {
            return $"{Name} auf Port {Port}: läuft";
        }
        return $"{Name} auf Port {Port}: aus";
    }
}
