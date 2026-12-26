class Server
{
    public string Name { get; set; } = "";
    public int Ram { get; set; }

    public string Beschreibung()
    {
        return "web1 mit 64 GB RAM";
    }
}
