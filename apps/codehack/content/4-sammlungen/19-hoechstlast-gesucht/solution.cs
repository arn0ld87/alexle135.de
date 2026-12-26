int[] lasten = new int[] { 35, 62, 91, 48, 84, 20 };
int hoechste = lasten[0];
int stunden = 0;
foreach (int last in lasten)
{
    if (last > hoechste)
    {
        hoechste = last;
    }
    if (last >= 80)
    {
        stunden++;
    }
}
Console.WriteLine($"Höchstlast: {hoechste}");
Console.WriteLine($"Stunden ab 80: {stunden}");
