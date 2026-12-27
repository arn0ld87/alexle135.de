int Restplatz(int gesamt, int belegt)
{
    int frei = belegt > gesamt ? 0 : gesamt - belegt;
    Console.WriteLine(frei);
    return frei;
}
