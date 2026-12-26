List<string> tickets = new List<string>();
while (true)
{
    string befehl = Console.ReadLine();
    if (befehl == "ende") break;
    if (befehl == "neu") tickets.Add(Console.ReadLine());
    else if (tickets.Count > 0) tickets.RemoveAt(tickets.Count - 1);
}
Console.WriteLine($"Offen: {tickets.Count}");
foreach (string ticket in tickets) Console.WriteLine(ticket);
