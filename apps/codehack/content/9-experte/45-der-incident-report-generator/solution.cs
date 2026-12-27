// 1. Einlesen
List<Eintrag> eintraege = new List<Eintrag>();
int zeilen = 0;
while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende")
    {
        break;
    }
    zeilen++;
    string[] felder = zeile.Split(';');
    if (felder.Length == 4)
    {
        eintraege.Add(new Eintrag(felder[0], felder[1], felder[2], felder[3]));
    }
}

// 2. Auswerten
List<Eintrag> fehler = eintraege.Where(e => e.Stufe == "ERROR").ToList();
List<string> jeServer = fehler
    .GroupBy(e => e.Server)
    .OrderByDescending(g => g.Count())
    .ThenBy(g => g.Key)
    .Select(g => $"{g.Key}: {g.Count()}")
    .ToList();

// 3. Ausgeben
Console.WriteLine("Incident-Report");
Console.WriteLine($"Zeilen: {zeilen}, ungültig: {zeilen - eintraege.Count}");
Console.WriteLine($"Fehler: {fehler.Count}");
if (fehler.Count == 0)
{
    Console.WriteLine("Keine Störung");
}
else
{
    foreach (string zeile in jeServer)
    {
        Console.WriteLine(zeile);
    }
    Eintrag erster = fehler.OrderBy(e => e.Zeit).First();
    Console.WriteLine($"Zuerst: {erster.Zeit} {erster.Server}, {erster.Meldung}");
}

record Eintrag(string Zeit, string Server, string Stufe, string Meldung);
