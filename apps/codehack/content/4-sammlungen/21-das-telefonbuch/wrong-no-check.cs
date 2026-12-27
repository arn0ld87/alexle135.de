Dictionary<string, string> buch = new Dictionary<string, string>();
int anzahl = int.Parse(Console.ReadLine());
for (int i = 0; i < anzahl; i++)
{
    string name = Console.ReadLine();
    buch[name] = Console.ReadLine();
}
Console.WriteLine(buch[Console.ReadLine()]);
