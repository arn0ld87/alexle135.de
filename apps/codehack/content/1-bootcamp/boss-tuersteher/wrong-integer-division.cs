string name = Console.ReadLine();
int geraete = int.Parse(Console.ReadLine());
int minuten = int.Parse(Console.ReadLine());
Console.WriteLine($"Zutritt für {name}");
Console.WriteLine($"{geraete} Geräte, {minuten / geraete} Minuten pro Gerät");
