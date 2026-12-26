List<string> TopDrei(List<Server> server)
{
    return server
        .Take(3)
        .OrderByDescending(s => s.Last)
        .ThenBy(s => s.Name)
        .Select(s => $"{s.Name} ({s.Last} %)")
        .ToList();
}

record Server(string Name, int Last);
