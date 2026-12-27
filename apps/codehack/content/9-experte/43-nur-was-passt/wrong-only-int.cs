string Spanne(List<int> werte)
{
    if (werte.Count == 0) return "leer";
    return $"{werte.Min()} bis {werte.Max()}";
}
