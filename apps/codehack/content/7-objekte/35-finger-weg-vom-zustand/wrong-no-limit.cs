class Drucker
{
    public int Papier { get; private set; }

    public void Nachfuellen(int blatt)
    {
        if (blatt >= 1) Papier += blatt;
    }

    public bool Drucke(int seiten)
    {
        if (seiten < 1 || seiten > Papier) return false;
        Papier -= seiten;
        return true;
    }
}
