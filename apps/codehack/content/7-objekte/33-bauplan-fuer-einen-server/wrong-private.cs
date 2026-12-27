class Server
{
    string Name { get; set; } = "";
    int Ram { get; set; }

    string Beschreibung()
    {
        return $"{Name} mit {Ram} GB RAM";
    }
}
