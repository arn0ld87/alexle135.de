Dictionary<string, int> summen = new Dictionary<string, int>();
List<string> geraete = new List<string>();
while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende")
    {
        break;
    }
    string[] teile = zeile.Split(';');
    string geraet = teile[0].Trim();
    int menge = int.Parse(teile[1].Trim());
    if (summen.ContainsKey(geraet))
    {
        summen[geraet] += menge;
    }
    else
    {
        summen[geraet] = menge;
        geraete.Add(geraet);
    }
}

string groesster = geraete[0];
foreach (string geraet in geraete)
{
    Console.WriteLine($"{geraet}: {summen[geraet]}");
    if (summen[geraet] > summen[groesster])
    {
        groesster = geraet;
    }
}
Console.WriteLine($"Datenfresser: {groesster}");
