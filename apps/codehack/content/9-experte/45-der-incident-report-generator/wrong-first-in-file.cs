List<string[]> eintraege = new List<string[]>();
int zeilen = 0;
while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende") break;
    zeilen++;
    string[] felder = zeile.Split(';');
    if (felder.Length == 4) eintraege.Add(felder);
}
List<string[]> fehler = eintraege.Where(e => e[2] == "ERROR").ToList();
Console.WriteLine("Incident-Report");
Console.WriteLine($"Zeilen: {zeilen}, ungültig: {zeilen - eintraege.Count}");
Console.WriteLine($"Fehler: {fehler.Count}");
if (fehler.Count == 0) Console.WriteLine("Keine Störung");
else
{
    foreach (var g in fehler.GroupBy(e => e[1]).OrderByDescending(g => g.Count()).ThenBy(g => g.Key))
        Console.WriteLine($"{g.Key}: {g.Count()}");
    Console.WriteLine($"Zuerst: {fehler[0][0]} {fehler[0][1]}, {fehler[0][3]}");
}
