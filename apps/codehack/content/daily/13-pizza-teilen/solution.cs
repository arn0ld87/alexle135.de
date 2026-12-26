int preis = int.Parse(Console.ReadLine());
int personen = int.Parse(Console.ReadLine());
double gesamt = preis + 3;
Console.WriteLine($"Jeder zahlt {gesamt / personen} Euro");
