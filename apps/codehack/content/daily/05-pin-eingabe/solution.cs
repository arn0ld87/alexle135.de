string eingabe = Console.ReadLine();
string pin = Console.ReadLine();
int versuche = int.Parse(Console.ReadLine());
if (versuche >= 3)
{
    Console.WriteLine("Gesperrt");
}
else if (eingabe == pin)
{
    Console.WriteLine("Willkommen");
}
else
{
    Console.WriteLine("Falsche PIN");
}
