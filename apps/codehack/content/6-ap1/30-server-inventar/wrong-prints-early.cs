int alle = 0;
int online = 0;
int ram = 0;
while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende") break;
    string[] felder = zeile.Split(';');
    alle++;
    if (felder[2] == "online")
    {
        online++;
        ram += int.Parse(felder[1]);
    }
    else Console.WriteLine($"Offline: {felder[0]}");
}
Console.WriteLine($"Online: {online} von {alle}");
Console.WriteLine($"RAM online: {ram} GB");
