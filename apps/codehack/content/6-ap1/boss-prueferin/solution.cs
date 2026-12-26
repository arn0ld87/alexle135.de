int bedarf = int.Parse(Console.ReadLine());
int groesse = int.Parse(Console.ReadLine());
int watt = int.Parse(Console.ReadLine());
int cent = int.Parse(Console.ReadLine());

int platten = 3;
while ((platten - 1) * groesse < bedarf)
{
    platten++;
}
double kwh = platten * watt * 24 * 365 / 1000.0;
double euro = kwh * cent / 100;
Console.WriteLine($"Platten: {platten}");
Console.WriteLine($"Nutzbar: {(platten - 1) * groesse} TB");
Console.WriteLine($"Energie: {Math.Round(kwh, 2)} kWh");
Console.WriteLine($"Kosten: {Math.Round(euro, 2)} Euro");
