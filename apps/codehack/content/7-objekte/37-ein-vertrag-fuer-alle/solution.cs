interface IPruefbar
{
    bool IstOk();
}

class Festplatte : IPruefbar
{
    private int belegt;

    public Festplatte(int belegt)
    {
        this.belegt = belegt;
    }

    public bool IstOk()
    {
        return belegt < 90;
    }
}

class Dienst : IPruefbar
{
    private bool laeuft;

    public Dienst(bool laeuft)
    {
        this.laeuft = laeuft;
    }

    public bool IstOk()
    {
        return laeuft;
    }
}

class Waechter
{
    public int Stoerungen(List<IPruefbar> teile)
    {
        int anzahl = 0;
        foreach (IPruefbar teil in teile)
        {
            if (!teil.IstOk())
            {
                anzahl++;
            }
        }
        return anzahl;
    }
}
