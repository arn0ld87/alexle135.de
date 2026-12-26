int energie = int.Parse(Console.ReadLine());
int kosten = int.Parse(Console.ReadLine());
int runde = 0;
while (energie > 0)
{
    runde++;
    energie -= kosten;
    if (runde % 3 == 0)
    {
        energie -= 5;
    }
    if (energie < 0)
    {
        energie = 0;
    }
    Console.WriteLine($"Runde {runde}: {energie}");
}
Console.WriteLine($"Gestoppt nach {runde} Runden");
