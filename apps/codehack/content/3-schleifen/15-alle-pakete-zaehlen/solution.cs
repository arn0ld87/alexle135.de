int anzahl = int.Parse(Console.ReadLine());
int summe = 0;
for (int i = 0; i < anzahl; i++)
{
    summe += int.Parse(Console.ReadLine());
}
Console.WriteLine($"Summe: {summe}");
