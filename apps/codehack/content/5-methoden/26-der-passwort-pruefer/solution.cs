bool IstSicher(string passwort)
{
    bool ziffer = false;
    bool gross = false;
    foreach (char zeichen in passwort)
    {
        if (char.IsDigit(zeichen))
        {
            ziffer = true;
        }
        if (char.IsUpper(zeichen))
        {
            gross = true;
        }
    }
    return passwort.Length >= 12 && ziffer && gross;
}
