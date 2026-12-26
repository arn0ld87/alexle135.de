void Melde(int grad, string geraet)
{
    if (grad >= 80) Console.WriteLine($"{geraet}: {grad} Grad!");
    else Console.WriteLine($"{geraet}: {grad} Grad");
}
