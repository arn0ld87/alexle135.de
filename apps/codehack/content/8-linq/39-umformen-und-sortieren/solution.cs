List<string> TopDrei(List<Server> server)
{
    return server
        .OrderByDescending(s => s.Last)
        .ThenBy(s => s.Name)
        .Take(3)
        .Select(s => $"{s.Name} ({s.Last} %)")
        .ToList();
}

record Server(string Name, int Last);
