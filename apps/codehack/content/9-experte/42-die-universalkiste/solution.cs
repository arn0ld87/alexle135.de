class Kiste<T>
{
    private List<T> inhalt = new List<T>();

    public int Anzahl
    {
        get { return inhalt.Count; }
    }

    public void Rein(T ding)
    {
        inhalt.Add(ding);
    }

    public T Raus()
    {
        if (inhalt.Count == 0)
        {
            throw new InvalidOperationException("Kiste ist leer");
        }
        T ding = inhalt[inhalt.Count - 1];
        inhalt.RemoveAt(inhalt.Count - 1);
        return ding;
    }
}
