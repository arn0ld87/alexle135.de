List<string> JeStufe(List<string> zeilen)
{
    return zeilen
        .GroupBy(z => z.Split(' ')[0])
        .OrderBy(g => g.Key)
        .Select(g => $"{g.Key}: {g.Count()}")
        .ToList();
}
