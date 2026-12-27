int code = int.Parse(Console.ReadLine());
if (code == 200) Console.WriteLine("Alles in Ordnung");
else if (code == 403) Console.WriteLine("Zugriff verboten");
else if (code == 404) Console.WriteLine("Nicht gefunden");
else if (code == 500) Console.WriteLine("Serverfehler");
else Console.WriteLine("Unbekannter Code");
