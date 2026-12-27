Console.WriteLine(Restplatz(500, 380));

int Restplatz(int gesamt, int belegt)
{
    if (belegt > gesamt)
    {
        return 0;
    }
    return gesamt - belegt;
}
