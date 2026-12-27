int tage = 0;
for (int i = 0; i < 7; i++)
{
    int schritte = int.Parse(Console.ReadLine());
    if (schritte >= 10000)
    {
        tage++;
    }
}
Console.WriteLine($"Tage am Ziel: {tage}");
