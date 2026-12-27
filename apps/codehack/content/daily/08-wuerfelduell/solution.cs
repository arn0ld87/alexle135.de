int eins = int.Parse(Console.ReadLine());
int zwei = int.Parse(Console.ReadLine());
if (eins > zwei)
{
    Console.WriteLine("Eins gewinnt");
}
else if (zwei > eins)
{
    Console.WriteLine("Zwei gewinnt");
}
else
{
    Console.WriteLine("Gleichstand");
}
