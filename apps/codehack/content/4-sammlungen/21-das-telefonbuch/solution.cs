Dictionary<string, string> buch = new Dictionary<string, string>();
int anzahl = int.Parse(Console.ReadLine());
for (int i = 0; i < anzahl; i++)
{
    string name = Console.ReadLine();
    string nummer = Console.ReadLine();
    buch[name] = nummer;
}
string gesucht = Console.ReadLine();
if (buch.ContainsKey(gesucht))
{
    Console.WriteLine(buch[gesucht]);
}
else
{
    Console.WriteLine("Kein Eintrag");
}
