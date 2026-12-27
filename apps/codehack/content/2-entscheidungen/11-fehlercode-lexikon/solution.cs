int code = int.Parse(Console.ReadLine());

switch (code)
{
    case 200:
        Console.WriteLine("Alles in Ordnung");
        break;
    case 403:
        Console.WriteLine("Zugriff verboten");
        break;
    case 404:
        Console.WriteLine("Nicht gefunden");
        break;
    case 500:
        Console.WriteLine("Serverfehler");
        break;
    default:
        Console.WriteLine("Unbekannter Code");
        break;
}
