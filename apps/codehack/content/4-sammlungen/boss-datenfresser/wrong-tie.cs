Dictionary<string, int> summen = new Dictionary<string, int>();
while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende") break;
    string[] teile = zeile.Split(';');
    string name = teile[0].Trim();
    int menge = int.Parse(teile[1].Trim());
    summen[name] = summen.ContainsKey(name) ? summen[name] + menge : menge;
}
string groesster = summen.Keys.First();
foreach (string geraet in summen.Keys)
{
    Console.WriteLine($"{geraet}: {summen[geraet]}");
    if (summen[geraet] >= summen[groesster]) groesster = geraet;
}
Console.WriteLine($"Datenfresser: {groesster}");
