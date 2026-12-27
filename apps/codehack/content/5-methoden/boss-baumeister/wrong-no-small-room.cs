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
    return $"{flaeche} qm, {Racks(flaeche)} Racks";
}
