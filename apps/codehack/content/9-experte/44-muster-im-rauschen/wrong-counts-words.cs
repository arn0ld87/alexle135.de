string Angreifer(string zeile)
{
    if (!zeile.Contains("Failed password")) return "unauffällig";
    string[] w = zeile.Split(' ');
    return zeile.Contains("invalid user") ? $"{w[5]} von {w[7]}" : $"{w[3]} von {w[5]}";
}
