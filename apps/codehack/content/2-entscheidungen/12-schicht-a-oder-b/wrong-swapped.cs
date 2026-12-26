int woche = int.Parse(Console.ReadLine());
if (woche % 2 == 0)
{
    Console.WriteLine("Schicht A");
}
else
{
    Console.WriteLine("Schicht B");
}
if (woche % 4 == 0)
{
    Console.WriteLine("Wartung");
}
