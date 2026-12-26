string Spanne<T>(List<T> werte) where T : IComparable<T>
{
    if (werte.Count == 0)
    {
        return "leer";
    }
    T kleinster = werte[0];
    T groesster = werte[0];
    foreach (T wert in werte)
    {
        if (wert.CompareTo(kleinster) < 0)
        {
            kleinster = wert;
        }
        if (wert.CompareTo(groesster) > 0)
        {
            groesster = wert;
        }
    }
    return $"{kleinster} bis {groesster}";
}
