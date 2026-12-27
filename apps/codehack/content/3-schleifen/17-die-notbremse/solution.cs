while (true)
{
    string zeile = Console.ReadLine();
    if (zeile == "ende")
    {
        break;
    }
    int grad = int.Parse(zeile);
    if (grad < 0)
    {
        continue;
    }
    if (grad >= 90)
    {
        Console.WriteLine("Not-Aus");
        break;
    }
    Console.WriteLine(grad);
}
