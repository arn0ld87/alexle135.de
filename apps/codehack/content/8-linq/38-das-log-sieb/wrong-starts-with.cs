List<string> NurFehler(List<string> zeilen)
{
    return zeilen.Where(z => z.StartsWith("ERROR") && !z.Contains("TEST")).ToList();
}
