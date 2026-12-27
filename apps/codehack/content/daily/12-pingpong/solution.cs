int ende = int.Parse(Console.ReadLine());
for (int i = 1; i <= ende; i++)
{
    if (i % 3 == 0 && i % 5 == 0)
    {
        Console.WriteLine("PingPong");
    }
    else if (i % 3 == 0)
    {
        Console.WriteLine("Ping");
    }
    else if (i % 5 == 0)
    {
        Console.WriteLine("Pong");
    }
    else
    {
        Console.WriteLine(i);
    }
}
