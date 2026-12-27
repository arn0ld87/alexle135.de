int akku = int.Parse(Console.ReadLine());
int verbrauch = int.Parse(Console.ReadLine());
akku -= verbrauch;
while (akku >= 0)
{
    Console.WriteLine(akku);
    akku -= verbrauch;
}
Console.WriteLine("Leer");
