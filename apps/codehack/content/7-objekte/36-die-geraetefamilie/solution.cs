class Geraet
{
    public string Name { get; }

    public Geraet(string name)
    {
        Name = name;
    }

    public virtual string Aufgabe()
    {
        return $"{Name} steht nur da";
    }
}

class Router : Geraet
{
    public Router(string name) : base(name)
    {
    }

    public override string Aufgabe()
    {
        return $"{Name} verbindet Netze";
    }
}

class Switch : Geraet
{
    public int Ports { get; }

    public Switch(string name, int ports) : base(name)
    {
        Ports = ports;
    }

    public override string Aufgabe()
    {
        return $"{Name} verbindet {Ports} Geräte";
    }
}
