class Dienst
{
    public string Name { get; set; }
    public int Port { get; set; }
    static bool laeuft;

    public Dienst(string name, int port)
    {
        Name = name;
        Port = port;
    }

    public void Starte() { laeuft = true; }
    public void Stoppe() { laeuft = false; }
    public string Status() { return $"{Name} auf Port {Port}: {(laeuft ? "läuft" : "aus")}"; }
}
