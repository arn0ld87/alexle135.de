using System.Text.RegularExpressions;

string Angreifer(string zeile)
{
    Match treffer = Regex.Match(zeile, @"Failed password for (?:invalid user )?(?<name>\S+) from (?<ip>\S+)");
    if (!treffer.Success)
    {
        return "unauffällig";
    }
    return $"{treffer.Groups["name"].Value} von {treffer.Groups["ip"].Value}";
}
