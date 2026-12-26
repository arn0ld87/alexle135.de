class Geraet
{
    public string Name { get; }
    public Geraet(string name) { Name = name; }
    public virtual int Watt() => 50;
}

class Server : Geraet
{
    int cpus;
    public Server(string name, int cpus) : base(name) { this.cpus = cpus; }
    public override int Watt() => 100 + 80 * cpus;
}

class Switch : Geraet
{
    int ports;
    public Switch(string name, int ports) : base(name) { this.ports = ports; }
    public override int Watt() => 20 + 2 * ports;
}

class Rack
{
    List<Geraet> geraete = new List<Geraet>();
    int plaetze;
    public Rack(int plaetze) { this.plaetze = plaetze; }
    public int Frei => plaetze - geraete.Count;
    public bool Einbauen(Geraet g) { geraete.Add(g); return true; }
    public int Leistung() => geraete.Sum(g => g.Watt());
}
