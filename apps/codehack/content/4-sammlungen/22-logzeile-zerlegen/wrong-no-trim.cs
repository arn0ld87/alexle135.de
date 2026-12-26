string zeile = Console.ReadLine();
string[] teile = zeile.Split(';');
Console.WriteLine($"{teile[1]}: {teile[2]}");
Console.WriteLine($"Zeit: {teile[0]}");
