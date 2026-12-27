string zeile = Console.ReadLine();
string[] teile = zeile.Split(" ; ");
Console.WriteLine($"{teile[1].Trim()}: {teile[2].Trim()}");
Console.WriteLine($"Zeit: {teile[0].Trim()}");
