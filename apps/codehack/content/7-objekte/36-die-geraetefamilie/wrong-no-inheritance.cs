class Geraet
{
    public string Name { get; }
    public Geraet(string name) { Name = name; }
    public virtual string Aufgabe() { return $"{Name} steht nur da"; }
}

class Router
{
    string name;
    public Router(string name) { this.name = name; }
    public string Aufgabe() { return $"{name} verbindet Netze"; }
}

class Switch
{
    string name;
    int ports;
    public Switch(string name, int ports) { this.name = name; this.ports = ports; }
    public string Aufgabe() { return $"{name} verbindet {ports} Geräte"; }
}
