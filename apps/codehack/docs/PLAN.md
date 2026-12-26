# CodeHack: Plan für den Neubau

Stand: 26.12.2026. Status: Schritt 1 bis 3 abgenommen, Schritt 4 gebaut.

Alle Aufgaben, Titel und Bosse sind neu geschrieben. Vom Original sind nur eine
Projektseite und ein Blogartikel erhalten, keine Aufgabentexte.

## Entscheidungen

- 45 Aufgaben plus 8 Bosse. Track 9 endet mit Aufgabe 45 statt mit einem Boss.
- Den Einstieg wählt man beim ersten Start; alle Tracks bis dahin sind offen.
- Streak: Tage in Folge, je +0,25, höchstens x3 (ab Tag 9). Ein verpasster Tag
  senkt den Bonus um eine Stufe, statt ihn zu löschen.
- Die Namen der Level 2 bis 11 sind neu erfunden.
- XP und Bytes gibt es je Aufgabe einmal, Bytes sind die Hälfte der Basis-XP.
- Compilerfehler zählen nicht als Versuch. Bosse geben keinen Bonus für fehlende Tipps.
- Tagesaufgabe: 14 eigene, kurze Aufgaben im Wechsel, nach dem Datum gewählt und deshalb für alle gleich.
  Sie brauchen höchstens Wissen aus Track 3 und geben doppelte Bytes.
- Shop: Farben im Editor, Schreibmarke und Klang. Alles gegen Bytes, nichts davon erleichtert das Spiel.
- Offline: Die Dateien werden erst gespeichert, wenn C# läuft. Updates laden nur auf Knopfdruck neu.
- Wer einen Track überspringt, kann sofort gegen dessen Boss antreten.

## Lehrplan

Testarten: **E** = Eingaben mit sichtbaren und versteckten Testfällen,
**M** = versteckte Aufrufe der geschriebenen Methode oder Klasse,
**V** = die Prüfung tauscht vorgegebene Startwerte aus,
**S** = Strukturprüfung am Syntaxbaum (z. B. „nutzt eine Schleife“).

### Track 1: Hacker Bootcamp

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 1 | Erstes Signal | `Console.WriteLine` | S |
| 2 | Der beschriftete Briefkasten | Variable, `string` | V, S |
| 3 | Rechnen mit Ports | `int`, Grundrechenarten | V, S |
| 4 | Ausweis drucken | String-Interpolation | V, S |
| 5 | Wer ist da? | `Console.ReadLine` | E |
| 6 | Aus Text wird Zahl | `int.Parse` | E |
| 7 | Wie lange lädt das? | `double`, Division | E |
| B1 | Boss: Der Türsteher | Track 1 kombiniert | E |

### Track 2: Entscheidungen

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 8 | Zugang erlaubt? | `if` / `else`, Vergleiche | E |
| 9 | Ampel für die Festplatte | `else if`, Reihenfolge | E |
| 10 | Zwei Schlüssel, eine Tür | `&&`, `\|\|`, `!` | E |
| 11 | Das Fehlercode-Lexikon | `switch` | E |
| 12 | Schicht A oder B? | Rest mit `%` | E |
| B2 | Boss: Die Firewall | Regeln kombinieren | E |

### Track 3: Schleifen

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 13 | Countdown | `for` | E, S |
| 14 | Ping bis zur Antwort | `while` | E |
| 15 | Alle Pakete zählen | Summe aufbauen | E |
| 16 | Der Fortschrittsbalken | verschachtelte Schleifen | E |
| 17 | Die Notbremse | `break`, `continue` | E |
| B3 | Boss: Der Endlosläufer | Schleifen kombinieren | E |

### Track 4: Sammlungen und Text

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 18 | Das Rack mit festen Plätzen | Array, Index | E, V |
| 19 | Höchstlast gesucht | `foreach`, Maximum | V, S |
| 20 | Die Ticket-Schlange | `List<T>` | E |
| 21 | Das Telefonbuch | `Dictionary<TKey, TValue>` | E |
| 22 | Logzeile zerlegen | `Split`, `Trim` | E |
| B4 | Boss: Der Datenfresser | Sammlungen kombinieren | E |

### Track 5: Methoden

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 23 | Dein eigener Befehl | Methode definieren, aufrufen | M |
| 24 | Zutaten rein | Parameter | M |
| 25 | Ergebnis zurück | `return` | M |
| 26 | Der Passwort-Prüfer | `bool`-Methode, Zeichen prüfen | M |
| 27 | Sicher einlesen | `int.TryParse`, `out` | M |
| B5 | Boss: Der Baumeister | Problem in Methoden zerlegen | M |

### Track 6: AP1-Werkstatt

Angelehnt an AP1-Themen, selbst geschrieben, keine Originalprüfungen.

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 28 | RAID-Rechner | Nettokapazität RAID 0, 1, 5, 6, 10 | M |
| 29 | Subnetz-Rechner | Netz, Broadcast, nutzbare Hosts | M |
| 30 | Server-Inventar | Datensätze auswerten | E |
| 31 | Wie lange dauert das Backup? | Bit und Byte, MB und MiB | M |
| 32 | Was kostet der Serverraum? | Leistung, Energie, Stromkosten | M |
| B6 | Boss: Die Prüferin | gemischtes AP1-Szenario | E |

### Track 7: Objektorientierung

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 33 | Bauplan für einen Server | Klasse, Objekt | M |
| 34 | Startklar | Konstruktor | M |
| 35 | Finger weg vom Zustand | Kapselung, Properties | M |
| 36 | Die Gerätefamilie | Vererbung, `override` | M |
| 37 | Ein Vertrag für alle | Interface, Polymorphie | M |
| B7 | Boss: Die Architektin | kleines Objektmodell | M |

### Track 8: LINQ und Fehler

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 38 | Das Log-Sieb | `Where`, Lambda | M |
| 39 | Umformen und sortieren | `Select`, `OrderBy` | M |
| 40 | Stapel bilden | `GroupBy`, `Count` | M |
| 41 | Absturz abfangen | `try` / `catch`, eigene Exception | M, S |
| B8 | Boss: Der Datenstrom | Log mit LINQ auswerten | M |

### Track 9: Experte

| Nr. | Titel | Lernziel | Test |
|---|---|---|---|
| 42 | Die Universalkiste | generische Klasse | M |
| 43 | Nur was passt | generische Methode, `where T :` | M |
| 44 | Muster im Rauschen | Regex, Gruppen | M |
| 45 | Der Incident-Report-Generator | Abschlussprojekt | E |

Track 9 hat keinen Boss: Aufgabe 45 ist der Abschluss.

## Technik

| Bereich | Wahl |
|---|---|
| Oberfläche | Svelte 5.63, Vite 8.4, TypeScript 7.1 (strict) |
| Editor | CodeMirror 6 mit `@codemirror/legacy-modes` (C#) |
| C#-Ausführung | .NET 10 (LTS), Roslyn, Projekt `Microsoft.NET.Sdk.WebAssembly` |
| Schema | Zod 4.6 |
| Tests | Vitest 5.1, Playwright 1.66, axe-core |
| PWA | vite-plugin-pwa 2.0 |
| Pakete | npm mit Lockfile |

Die Ordner beschreibt die [README](../README.md#aufbau).

### Ausführung

1. Der Worker lädt .NET und Roslyn. Die Oberfläche läuft getrennt weiter.
2. Roslyn kompiliert im Speicher. Fehler kommen mit Zeile, Nummer (`CS1002`),
   Originalmeldung und deutscher Erklärung zurück.
3. Jeder Testfall startet mit frischem Zustand.
4. Ein Wächter im Code hält Endlosschleifen nach fünf Sekunden an. Greift er nicht,
   beendet die Oberfläche den Worker und startet einen neuen. Ladezeit und Kompilieren zählen nicht zum Limit.

Versteckte Tests liegen im Browser und sind mit Entwicklerwerkzeugen auffindbar.
Sie verhindern geratene und eingetippte Lösungen, keinen absichtlichen Betrug.
Eine spätere Rangliste braucht deshalb eine Prüfung auf dem Server.

### Spielstand

`localStorage` mit `schemaVersion`, Migration je Version, Export und Import als
JSON. Ein Import wird vor dem Übernehmen gegen das Schema geprüft.

### CSP der neuen Subdomain

Ziel: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'`, ohne
`unsafe-eval`. Ob .NET 10 und CodeMirror damit laufen, zeigt der Prototyp.

## Schritt 2: vorgeschlagene Grenzwerte

| Messung | Laptop | Handy |
|---|---|---|
| Erstes Laden, komprimiert | höchstens 15 MB | höchstens 15 MB |
| Start aus dem Cache bis bereit | höchstens 3 s | höchstens 8 s |
| Kompilieren und Prüfen, warm | höchstens 1 s | höchstens 3 s |
| Neustart nach Endlosschleife | höchstens 3 s | höchstens 8 s |

Gemessen werden .NET-Interpreter und, falls nötig, AOT; .NET 11 als Vergleich.
