string Spanne<T>(List<T> werte) where T : IComparable<T>
{
    if (werte.Count == 0) return "leer";
    return $"{werte[0]} bis {werte[werte.Count - 1]}";
}
