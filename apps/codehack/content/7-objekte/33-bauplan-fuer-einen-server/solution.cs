class Server
{
    public string Name { get; set; } = "";
    public int Ram { get; set; }

    public string Beschreibung()
    {
        return $"{Name} mit {Ram} GB RAM";
    }
}
