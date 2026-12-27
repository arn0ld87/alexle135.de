class Kiste<T>
{
    List<T> inhalt = new List<T>();
    public int Anzahl => inhalt.Count;
    public void Rein(T ding) { inhalt.Add(ding); }
    public T Raus()
    {
        if (inhalt.Count == 0) throw new InvalidOperationException("Kiste ist leer");
        T ding = inhalt[0];
        inhalt.RemoveAt(0);
        return ding;
    }
}
