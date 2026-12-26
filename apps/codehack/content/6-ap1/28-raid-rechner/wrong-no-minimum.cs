int Netto(int level, int platten, int groesse)
{
    switch (level)
    {
        case 0: return platten * groesse;
        case 1: return groesse;
        case 5: return (platten - 1) * groesse;
        case 6: return (platten - 2) * groesse;
        case 10: return platten / 2 * groesse;
        default: return 0;
    }
}
