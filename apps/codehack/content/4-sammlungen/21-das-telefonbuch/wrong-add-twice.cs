Dictionary<string, string> buch = new Dictionary<string, string>();
int anzahl = int.Parse(Console.ReadLine());
for (int i = 0; i < anzahl; i++)
{
    buch.Add(Console.ReadLine(), Console.ReadLine());
}
string gesucht = Console.ReadLine();
Console.WriteLine(buch.ContainsKey(gesucht) ? buch[gesucht] : "Kein Eintrag");
