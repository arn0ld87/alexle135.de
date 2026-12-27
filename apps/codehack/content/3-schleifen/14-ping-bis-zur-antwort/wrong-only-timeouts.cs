string zeile = Console.ReadLine();
int versuche = 0;
while (zeile != "Antwort")
{
    zeile = Console.ReadLine();
    versuche++;
}
Console.WriteLine($"Versuche: {versuche}");
