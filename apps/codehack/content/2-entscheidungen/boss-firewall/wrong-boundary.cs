int port = int.Parse(Console.ReadLine());
string herkunft = Console.ReadLine();
if (port < 1 || port > 65535) Console.WriteLine("Ungültig");
else if (port == 23) Console.WriteLine("Blockiert");
else if (herkunft == "extern") Console.WriteLine(port == 443 ? "Erlaubt" : "Blockiert");
else if (port <= 1024) Console.WriteLine("Erlaubt");
else Console.WriteLine("Prüfen");
