class Geraet
{
    public string Name { get; }
    public Geraet(string name) { Name = name; }
    public string Aufgabe() { return $"{Name} steht nur da"; }
}

class Router : Geraet
{
    public Router(string name) : base(name) { }
    public new string Aufgabe() { return $"{Name} verbindet Netze"; }
}

class Switch : Geraet
{
    int ports;
    public Switch(string name, int ports) : base(name) { this.ports = ports; }
    public new string Aufgabe() { return $"{Name} verbindet {ports} Geräte"; }
}
