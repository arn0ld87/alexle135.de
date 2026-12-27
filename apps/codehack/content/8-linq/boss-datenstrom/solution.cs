List<string> Auswertung(List<string> zeilen)
{
    List<string> ergebnis = zeilen
        .Select(z => z.Split(' '))
        .Where(woerter => woerter.Length >= 3 && woerter[1] == "ERROR")
        .GroupBy(woerter => woerter[2])
        .OrderByDescending(g => g.Count())
        .ThenBy(g => g.Key)
        .Take(3)
        .Select(g => $"{g.Key}: {g.Count()}")
        .ToList();
    if (ergebnis.Count == 0)
    {
        ergebnis.Add("Alles ruhig");
    }
    return ergebnis;
}
