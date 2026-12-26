class Drucker
{
    public int Papier { get; set; }

    public void Nachfuellen(int blatt)
    {
        if (blatt < 1) return;
        Papier = Math.Min(250, Papier + blatt);
    }

    public bool Drucke(int seiten)
    {
        if (seiten < 1 || seiten > Papier) return false;
        Papier -= seiten;
        return true;
    }
}
