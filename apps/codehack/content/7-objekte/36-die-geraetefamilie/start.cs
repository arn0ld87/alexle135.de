class Geraet
{
    public string Name { get; }

    public Geraet(string name)
    {
        Name = name;
    }

    public string Aufgabe()
    {
        return $"{Name} steht nur da";
    }
}

// Hier fehlen Router und Switch.
