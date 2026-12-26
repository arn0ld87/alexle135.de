int alter = int.Parse(Console.ReadLine());
int preis = 11;
if (alter < 6)
{
    preis = 0;
}
else if (alter < 18)
{
    preis = 7;
}
else if (alter >= 65)
{
    preis = 8;
}
Console.WriteLine($"Eintritt: {preis} Euro");
