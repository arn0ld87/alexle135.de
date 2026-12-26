int alle = 0;
int online = 0;
int ram = 0;
List<string> offline = new List<string>();

while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende")
    {
        break;
    }
    string[] felder = zeile.Split(';');
    alle++;
    if (felder[2] == "online")
    {
        online++;
        ram += int.Parse(felder[1]);
    }
    else
    {
        offline.Add(felder[0]);
    }
}

Console.WriteLine($"Online: {online} von {alle}");
Console.WriteLine($"RAM online: {ram} GB");
foreach (string name in offline)
{
    Console.WriteLine($"Offline: {name}");
}
