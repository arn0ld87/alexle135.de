string zeile = Console.ReadLine();
int versuche = 1;
while (zeile != "Antwort")
{
    zeile = Console.ReadLine();
    versuche++;
}
Console.WriteLine($"Versuche: {versuche}");
