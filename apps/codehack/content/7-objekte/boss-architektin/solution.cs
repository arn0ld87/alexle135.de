class Geraet
{
    public string Name { get; }

    public Geraet(string name)
    {
        Name = name;
    }

    public virtual int Watt()
    {
        return 50;
    }
}

class Server : Geraet
{
    private int prozessoren;

    public Server(string name, int prozessoren) : base(name)
    {
        this.prozessoren = prozessoren;
    }

    public override int Watt()
    {
        return 100 + 80 * prozessoren;
    }
}

class Switch : Geraet
{
    private int ports;

    public Switch(string name, int ports) : base(name)
    {
        this.ports = ports;
    }

    public override int Watt()
    {
        return 20 + 2 * ports;
    }
}

class Rack
{
    private List<Geraet> geraete = new List<Geraet>();

    public int Frei { get; private set; }

    public Rack(int plaetze)
    {
        Frei = plaetze;
    }

    public bool Einbauen(Geraet geraet)
    {
        if (Frei == 0)
        {
            return false;
        }
        geraete.Add(geraet);
        Frei--;
        return true;
    }

    public int Leistung()
    {
        int summe = 0;
        foreach (Geraet geraet in geraete)
        {
            summe += geraet.Watt();
        }
        return summe;
    }
}
