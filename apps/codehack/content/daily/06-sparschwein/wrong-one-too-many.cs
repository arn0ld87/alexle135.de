int preis = int.Parse(Console.ReadLine());
int rate = int.Parse(Console.ReadLine());
int gespart = 0;
int wochen = 0;
while (gespart <= preis)
{
    gespart += rate;
    wochen++;
}
Console.WriteLine($"Wochen: {wochen}");
