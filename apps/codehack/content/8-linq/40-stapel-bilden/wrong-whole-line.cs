List<string> JeStufe(List<string> zeilen)
{
    return zeilen
        .GroupBy(z => z)
        .OrderByDescending(g => g.Count())
        .ThenBy(g => g.Key)
        .Select(g => $"{g.Key}: {g.Count()}")
        .ToList();
}
