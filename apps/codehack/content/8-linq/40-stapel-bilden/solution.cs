List<string> JeStufe(List<string> zeilen)
{
    return zeilen
        .GroupBy(z => z.Split(' ')[0])
        .OrderByDescending(g => g.Count())
        .ThenBy(g => g.Key)
        .Select(g => $"{g.Key}: {g.Count()}")
        .ToList();
}
