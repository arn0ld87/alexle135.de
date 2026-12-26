# Prototyp der C#-Ausführung

Stand: 26.12.2026. .NET 10.0.16, Roslyn 5.13.0. Status: Laptop bestanden, Startzeit auf dem
vermessenen iPhone nicht.

## Erste Messung

Laptop: Apple M3, Playwright ohne Fenster, Server auf demselben Mac.
iPhone 16 Pro: Safari, WLAN, zweiter von zwei Läufen (der erste lag nah daran: Start 14,5 s, Neustart 18,7 s).
Blockierungsmodus aus. Beide mit Interpreter, noch ohne Wächter.

| Messung | Grenze Laptop | WebKit, M3 | Grenze Handy | iPhone 16 Pro |
|---|---|---|---|---|
| Erstes Laden (Brotli) | 15 MB | 5,5 MB | 15 MB | 5,5 MB |
| Start aus dem Cache | 3 s | 0,48 s | 8 s | **17,4 s** |
| Kompilieren und 5 Tests | 1 s | 9 ms | 3 s | 0,18 s |
| LINQ-Programm | 1 s | 45 ms | 3 s | 0,92 s |
| Neustart nach Endlosschleife | 3 s | 0,50 s | 8 s | **20,6 s** |
| 20 Millionen Schleifendurchläufe | – | 32 ms | – | 1.471 ms |

Fett: Grenze gerissen.

## Ursache

Das iPhone führt auch JavaScript und WebAssembly ohne .NET stark verlangsamt aus.
WebKit auf dem Mac zeigt mit abgeschaltetem JIT fast dieselben Werte. Der JIT ist
auf diesem iPhone also sehr wahrscheinlich aus. Warum, ist offen.

| Messung | iPhone 16 Pro, Chrome | WebKit, M3, ohne JIT | WebKit, M3, mit JIT |
|---|---|---|---|
| JavaScript ohne .NET | 3.202 ms | 3.400 ms | 76 ms |
| WebAssembly ohne .NET | 727 ms | 852 ms | 28 ms |
| Start, klein (5,5 MB) | 13,9 s | 13,2 s | 0,47 s |
| Start, AOT (13,8 MB) | offen | 7,6 s | 0,47 s |
| Kompilieren und 5 Tests, klein | 222 ms | 191 ms | 13 ms |
| LINQ-Programm, klein | 752 ms | 718 ms | 48 ms |
| Prüfen nach Endlosschleife, klein | 158 ms | 152 ms | 13 ms |

Fast die ganze Startzeit ist das erste Kompilieren. Sie verteilt sich auf viele
Teile des Compilers, es gibt keinen einzelnen Bremsklotz.

## Entscheidung

Kleine Fassung ohne AOT. C# lädt im Hintergrund, sobald die App aufgeht.

## Änderungen danach

- **Wächter:** Der Code des Spielers bekommt in Schleifen und Methoden eine
  Prüfung. Endlosschleifen und Endlosrekursion enden ohne Neustart des Workers.
  Der Worker-Abbruch bleibt als Reserve für Code, den der Wächter nicht erreicht.
- **AOT-Fassung zum Vergleich:** 13,8 statt 5,5 MB (Brotli). Eine Datei ist
  entpackt 54 MB groß und überschreitet das Limit von Cloudflare (25 MiB je Datei).
- **Diagnose:** Die Messseite misst zusätzlich JavaScript und WebAssembly ohne
  .NET und teilt den Start in Laden, Runtime und Aufwärmen.

## Erkenntnisse

- .NET und Roslyn laufen mit `script-src 'self' 'wasm-unsafe-eval'`.
- Roslyn kann im Browser keine Debug-Symbole schreiben, weil es dafür einen
  zweiten Thread braucht. Die Zeile eines Absturzes merkt sich der Wächter.
- `Console.In` lässt sich im Browser setzen, aber nicht lesen.
- `Console.ReadKey` und `Console.Clear` gibt es im Browser nicht.

## Wiederholen

```bash
npm run build:runner && npm run build && npm run serve
```

`npm run build:runner:aot` baut vorher die AOT-Fassung zum Vergleich (einige Minuten).
`node scripts/measure-webkit.mjs nojit` misst wie auf dem langsamen iPhone.

Danach `http://localhost:4173/prototype.html` öffnen und „Messung starten“ wählen.
