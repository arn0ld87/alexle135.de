class Kiste<T>
{
    List<string> inhalt = new List<string>();
    public int Anzahl => inhalt.Count;
    public void Rein(string ding) { inhalt.Add(ding); }
    public string Raus()
    {
        if (inhalt.Count == 0) throw new InvalidOperationException("Kiste ist leer");
        string ding = inhalt[inhalt.Count - 1];
        inhalt.RemoveAt(inhalt.Count - 1);
        return ding;
    }
}
