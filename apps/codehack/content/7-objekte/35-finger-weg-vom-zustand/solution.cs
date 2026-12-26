class Drucker
{
    public int Papier { get; private set; }

    public void Nachfuellen(int blatt)
    {
        if (blatt < 1)
        {
            return;
        }
        Papier += blatt;
        if (Papier > 250)
        {
            Papier = 250;
        }
    }

    public bool Drucke(int seiten)
    {
        if (seiten < 1 || seiten > Papier)
        {
            return false;
        }
        Papier -= seiten;
        return true;
    }
}
