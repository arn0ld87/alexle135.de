int woche = int.Parse(Console.ReadLine());
if (woche % 4 == 0)
{
    Console.WriteLine("Wartung");
}
else if (woche % 2 == 0)
{
    Console.WriteLine("Schicht B");
}
else
{
    Console.WriteLine("Schicht A");
}
