int Netto(int level, int platten, int groesse)
{
    if (level == 0 && platten >= 2)
    {
        return platten * groesse;
    }
    if (level == 1 && platten >= 2)
    {
        return groesse;
    }
    if (level == 5 && platten >= 3)
    {
        return (platten - 1) * groesse;
    }
    if (level == 6 && platten >= 4)
    {
        return (platten - 2) * groesse;
    }
    if (level == 10 && platten >= 4 && platten % 2 == 0)
    {
        return platten / 2 * groesse;
    }
    return 0;
}
