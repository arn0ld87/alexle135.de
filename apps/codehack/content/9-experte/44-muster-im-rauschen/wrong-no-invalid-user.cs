using System.Text.RegularExpressions;

string Angreifer(string zeile)
{
    Match m = Regex.Match(zeile, @"Failed password for (?<name>\S+) from (?<ip>\S+)");
    return m.Success ? $"{m.Groups["name"].Value} von {m.Groups["ip"].Value}" : "unauffällig";
}
