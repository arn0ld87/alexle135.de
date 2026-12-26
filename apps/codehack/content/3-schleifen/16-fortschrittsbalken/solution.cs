int schritte = int.Parse(Console.ReadLine());
for (int s = 1; s <= schritte; s++)
{
    for (int i = 1; i <= schritte; i++)
    {
        if (i <= s)
        {
            Console.Write("#");
        }
        else
        {
            Console.Write(".");
        }
    }
    Console.WriteLine();
}
