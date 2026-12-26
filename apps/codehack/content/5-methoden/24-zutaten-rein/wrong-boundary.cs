void Melde(string geraet, int grad)
{
    if (grad > 80) Console.WriteLine($"{geraet}: {grad} Grad!");
    else Console.WriteLine($"{geraet}: {grad} Grad");
}
