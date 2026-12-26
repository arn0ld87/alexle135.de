bool karte = Console.ReadLine() == "ja";
bool handy = Console.ReadLine() == "ja";
bool gesperrt = Console.ReadLine() == "ja";
if ((karte || handy) && !gesperrt)
{
    Console.WriteLine("offen");
}
else
{
    Console.WriteLine("zu");
}
