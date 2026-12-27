string[] rack = new string[] { "Router", "Switch", "Server", "USV" };
int platz = int.Parse(Console.ReadLine());
Console.WriteLine(rack[platz - 1]);
Console.WriteLine($"Plätze: {rack.Length}");
