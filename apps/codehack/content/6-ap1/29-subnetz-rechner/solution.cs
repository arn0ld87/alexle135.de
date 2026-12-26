string Subnetz(string ip, int praefix)
{
    string[] teile = ip.Split('.');
    int letzte = int.Parse(teile[3]);
    int block = 256;
    for (int i = 24; i < praefix; i++)
    {
        block /= 2;
    }
    string anfang = $"{teile[0]}.{teile[1]}.{teile[2]}";
    int netz = letzte / block * block;
    int broadcast = netz + block - 1;
    return $"Netz {anfang}.{netz}, Broadcast {anfang}.{broadcast}, {block - 2} Hosts";
}
