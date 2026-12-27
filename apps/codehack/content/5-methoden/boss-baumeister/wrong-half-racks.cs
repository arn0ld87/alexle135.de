int Flaeche(int breite, int laenge) => breite * laenge;

double Racks(int flaeche) => flaeche / 3.0;

string Bauplan(int breite, int laenge)
{
    int flaeche = Flaeche(breite, laenge);
    return Racks(flaeche) < 1 ? "Zu klein" : $"{flaeche} qm, {Racks(flaeche)} Racks";
}
