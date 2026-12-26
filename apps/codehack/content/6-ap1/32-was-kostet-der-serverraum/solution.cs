double Jahreskosten(int watt, int stunden, int cent)
{
    double kwh = watt * stunden * 365 / 1000.0;
    return Math.Round(kwh * cent / 100, 2);
}
