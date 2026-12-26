string Subnetz(string ip, int praefix)
{
    string[] teile = ip.Split('.');
    int block = 256;
    for (int i = 24; i < praefix; i++) block /= 2;
    string anfang = $"{teile[0]}.{teile[1]}.{teile[2]}";
    return $"Netz {anfang}.0, Broadcast {anfang}.{block - 1}, {block - 2} Hosts";
}
