---
title: 'CodeHack – C# lernen als Spiel'
category: Web
summary: 'Ein C#-Lernspiel mit 45 Aufgaben, acht Bosskämpfen, Erfahrungspunkten und einer Aufgabe für jeden Tag. Läuft kostenlos im Browser, nach dem ersten Laden auch ohne Internet.'
meinTeil: 'Die erste Fassung stammt vom April. Beim Neubau im Dezember kamen Idee, Spielregeln, Bedingungen und die Messungen auf dem iPhone von mir. Den Code und die neuen Aufgabentexte hat Claude Code danach geschrieben.'
tags:
  - C#
  - Gamification
  - Interaktives Lernen
  - FiSi
techStack: ['TypeScript', 'Svelte 5', '.NET 10', 'Roslyn', 'WebAssembly']
heroImage: ../../assets/projects/csharp-trainer-foto.webp
heroImageAlt: 'Schwarzer Gamecontroller auf einem dicken Buch, daneben ein Bleistift.'
publishedAt: 2026-04-12
landingpage:
  titel: 'C# lernen im Browser: kostenlos mit 45 Aufgaben'
  beschreibung: 'C# lernen ohne Installation: 45 Aufgaben vom ersten Programm bis LINQ, mit Fehlererklärungen auf Deutsch. Kostenlos, ohne Konto, direkt im Browser.'
  einstieg: 'Mit CodeHack schreibst Du ab der ersten Minute echten C#-Code. 45 Aufgaben bauen aufeinander auf, Fehler erklärt das Spiel auf Deutsch. Du brauchst weder Visual Studio noch ein Konto.'
demoUrl: https://codehack.alex-schneider.dev/
appLabel: C# im Browser lernen
repoUrl: https://github.com/arn0ld87/alexle135.de/tree/main/apps/codehack
objekt: lernbuch
---

## Was das ist

[CodeHack](https://codehack.alex-schneider.dev/) ist ein C#-Lernspiel für den Browser. Du schreibst echten C#-Code, besiegst Bosse, sammelst XP und steigst im Level auf. 45 Aufgaben bauen aufeinander auf, von der ersten Ausgabe bis zu Generics und Regex.

Die erste Fassung habe ich im April gebaut, weil ich C# für die AP1 üben wollte, ohne etwas zu installieren. Ihr Quellcode ist verloren gegangen. Seit Dezember 2026 steht hier ein kompletter Neubau, mit neu geschriebenen Aufgaben.

### So sieht Deine erste Aufgabe aus

Du sollst zwei Zeilen ausgeben. Die Lösung ist kurz:

```csharp
Console.WriteLine("Signal steht.");
Console.WriteLine("Ich lerne C#.");
```

Schreibst Du `signal` klein, fällt die Lösung durch. C# nimmt Groß- und Kleinschreibung genau, und das lernst Du besser hier als nachts vor der Abgabe.

## Was drinsteckt

Der Lernweg in neun Tracks:

1. Bootcamp: Ausgabe, Variablen, Rechnen, Eingabe
2. Entscheidungen
3. Schleifen
4. Sammlungen, etwa Arrays und Dictionary
5. Methoden
6. Aufgaben im Stil der AP1
7. Objekte, Vererbung und Schnittstellen
8. LINQ und Fehlerbehandlung
9. Generics und Regex

Dazu kommen:

- 8 Bosse mit Timer (abschaltbar)
- jeden Tag eine Tagesaufgabe, für alle dieselbe
- XP, 12 Level, Serien und Erfolge
- ein Shop für Farben, Schreibmarken und Klänge, bezahlt mit Bytes aus dem Spiel
- kein Konto: Der Spielstand liegt in Deinem Browser und lässt sich als Datei sichern

Je nach Vorwissen steigst Du an einer anderen Stelle ein:

| Wer                       | Wo man einsteigt                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Absolute Anfänger         | Das Hacker Bootcamp (Aufgaben 1 bis 7) erklärt alles von null an, erst mit einem Bild aus dem Alltag, dann mit Fachwort.   |
| FISI-Umschüler            | Die Aufgaben 28 bis 32 lehnen sich an AP1-Themen an, etwa RAID, Subnetz und Backup. Es sind keine Original-Prüfungsfragen. |
| Entwickler, die C# lernen | Grundlagen überspringen und bei Objektorientierung, LINQ oder Generics einsteigen.                                         |

### Häufige Fragen

**Kostet das etwas?** Nein. Bytes für den Shop verdienst Du im Spiel.

**Muss ich etwas installieren?** Einen Browser. Beim ersten Besuch lädt er die C#-Laufzeit, das dauert auf dem Handy spürbar. Danach läuft das Spiel auch ohne Internet.

**Reicht das für die AP1?** Als Übung ja, als einzige Vorbereitung nicht. Was sonst noch dazugehört, sammle ich im [FISI-Lernpfad](/fisi/). Steht bei Dir schon das Abschlussprojekt an, kannst Du mit FiSi GUI Deinen [Projektantrag prüfen](/projekte/fisi-gui/).

## Wie es gebaut ist

Früher schickte das Spiel Deinen Code an die Wandbox-API. Jetzt läuft der C#-Compiler Roslyn selbst im Browser, als WebAssembly in einem Web Worker. Dein Code verlässt das Gerät nicht, und eine Endlosschleife wird nach kurzer Zeit abgebrochen.

Jede Lösung muss mehrere Tests bestehen, auch versteckte. Ein fest eingetipptes Ergebnis fällt durch. Bei Compilerfehlern zeigt das Spiel die Zeile, die Originalmeldung und eine Erklärung auf Deutsch. Bei jeder Änderung am Spiel prüft die CI, dass jede Musterlösung besteht und die hinterlegten falschen Lösungen durchfallen.

Beim ersten Besuch lädt der Browser die ganze C#-Laufzeit. Auf meinem iPhone 16 Pro dauerte der Start im Prototyp rund 14 Sekunden, am Rechner geht es deutlich schneller. Konto, Cloud-Speicher und Rangliste aus der ersten Fassung fehlen noch.

## Was ich dabei gelernt habe

Gamification ist kein Gimmick. XP, Level und Streaks machen den Unterschied zwischen „mache ich vielleicht morgen“ und „noch eine Aufgabe, dann bin ich auf Level 7“.

Anfänger brauchen andere Erklärungen. „Eine Variable ist ein typisierter Speicherplatz“ hilft niemandem, der noch nie programmiert hat, „ein beschrifteter Briefkasten“ schon eher.

Und Code gehört in ein Repo, auch wenn er nur ein Hobby ist. Die erste Fassung ist weg, die neue liegt [auf GitHub](https://github.com/arn0ld87/alexle135.de/tree/main/apps/codehack).

### Wie es angefangen hat

C# gehört zum Stoff für die AP1, und ich wollte im Browser üben: Code tippen, ausführen, sofort sehen, ob es stimmt. Etwas Passendes auf Deutsch fand ich nicht.

Version 1 war eine HTML-Seite mit dem Ace-Editor und 30 Aufgaben, von „Hello World“ bis zum Incident-Report. Den Code schickte sie an Wandbox, einen kostenlosen Online-Compiler, und verglich die Ausgabe. Das hat funktioniert, sich aber angefühlt wie Hausaufgaben. Warum sollte ich Aufgabe 17 machen, wenn niemand mitzählt?

Deshalb habe ich mir angeschaut, was Duolingo und Codecademy anders machen, und XP, Level, Streaks und Bosse eingebaut. Aus dem C#-Trainer wurde CodeHack. Die Seite blieb eine statische App ohne Framework und ohne Build-Schritt, dazu kam Supabase für Konten und Rangliste. Bosse sind dabei der ehrlichste Test: leerer Editor, laufender Timer, keine Tipps.
