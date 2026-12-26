class Dienst
{
    public string Name { get; set; }
    public int Port { get; set; }
    public bool Laeuft { get; set; }

    public Dienst(string name, int port)
    {
        Name = name;
        Port = port;
    }

    public void Starte() { Laeuft = !Laeuft; }
    public void Stoppe() { Laeuft = !Laeuft; }
    public string Status() { return $"{Name} auf Port {Port}: {(Laeuft ? "läuft" : "aus")}"; }
}
