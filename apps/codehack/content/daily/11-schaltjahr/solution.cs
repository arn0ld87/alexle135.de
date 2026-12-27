int jahr = int.Parse(Console.ReadLine());
if (jahr % 400 == 0 || (jahr % 4 == 0 && jahr % 100 != 0))
{
    Console.WriteLine("Schaltjahr");
}
else
{
    Console.WriteLine("Normales Jahr");
}
