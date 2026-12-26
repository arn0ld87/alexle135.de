List<string> NurFehler(List<string> zeilen)
{
    return zeilen.Where(z => z.Contains("ERROR") && !z.Contains("TEST")).ToList();
}
