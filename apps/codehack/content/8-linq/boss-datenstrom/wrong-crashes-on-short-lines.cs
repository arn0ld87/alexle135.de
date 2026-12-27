List<string> Auswertung(List<string> zeilen)
{
    List<string> ergebnis = zeilen
        .Select(z => z.Split(' '))
        .Where(w => w[1] == "ERROR")
        .GroupBy(w => w[2])
        .OrderByDescending(g => g.Count())
        .ThenBy(g => g.Key)
        .Take(3)
        .Select(g => $"{g.Key}: {g.Count()}")
        .ToList();
    return ergebnis.Count > 0 ? ergebnis : new List<string> { "Alles ruhig" };
}
