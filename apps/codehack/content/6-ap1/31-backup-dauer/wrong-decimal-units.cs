double BackupMinuten(double gib, double mbit)
{
    double bit = gib * 1000.0 * 1000.0 * 1000.0 * 8;
    double sekunden = bit / (mbit * 1000.0 * 1000.0);
    return Math.Round(sekunden / 60, 1);
}
