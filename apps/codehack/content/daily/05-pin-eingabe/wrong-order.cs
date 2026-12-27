string eingabe = Console.ReadLine();
string pin = Console.ReadLine();
int versuche = int.Parse(Console.ReadLine());
if (eingabe == pin) Console.WriteLine("Willkommen");
else if (versuche >= 3) Console.WriteLine("Gesperrt");
else Console.WriteLine("Falsche PIN");
