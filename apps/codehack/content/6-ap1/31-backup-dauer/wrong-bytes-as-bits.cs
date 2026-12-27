double BackupMinuten(double gib, double mbit)
{
    double byteZahl = gib * 1024.0 * 1024.0 * 1024.0;
    double sekunden = byteZahl / (mbit * 1000.0 * 1000.0);
    return Math.Round(sekunden / 60, 1);
}
