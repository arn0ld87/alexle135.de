int Flaeche(int breite, int laenge)
{
    return breite * laenge;
}

int Racks(int flaeche)
{
    return flaeche / 3;
}

string Bauplan(int breite, int laenge)
{
    int flaeche = Flaeche(breite, laenge);
    int racks = Racks(flaeche);
    if (racks == 0)
    {
        return "Zu klein";
    }
    return $"{flaeche} qm, {racks} Racks";
}
