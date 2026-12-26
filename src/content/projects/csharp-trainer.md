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
demoUrl: https://codehack.alex-schneider.dev/
appLabel: CodeHack spielen
repoUrl: https://github.com/arn0ld87/alexle135.de/tree/main/apps/codehack
objekt: lernbuch
---

## Was das ist

[CodeHack](https://codehack.alex-schneider.dev/) ist ein C#-Lernspiel für den Browser. Du schreibst echten C#-Code, besiegst Bosse, sammelst XP und steigst im Level auf. 45 Aufgaben bauen aufeinander auf, von der ersten Ausgabe bis zu Generics und Regex.

Die erste Fassung habe ich im April gebaut, weil ich C# für die AP1 üben wollte, ohne etwas zu installieren. Ihr Quellcode ist verloren gegangen. Seit Dezember 2026 steht hier ein kompletter Neubau, mit neu geschriebenen Aufgaben.

## Was drinsteckt

- 45 Aufgaben in 9 Tracks, 8 Bosse mit Timer (abschaltbar)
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

## Wie es gebaut ist

Früher schickte das Spiel Deinen Code an die Wandbox-API. Jetzt läuft der C#-Compiler Roslyn selbst im Browser, als WebAssembly in einem Web Worker. Dein Code verlässt das Gerät nicht, und eine Endlosschleife wird nach kurzer Zeit abgebrochen.

Jede Lösung muss mehrere Tests bestehen, auch versteckte. Ein fest eingetipptes Ergebnis fällt durch. Bei Compilerfehlern zeigt das Spiel die Zeile, die Originalmeldung und eine Erklärung auf Deutsch. Bei jeder Änderung am Spiel prüft die CI, dass jede Musterlösung besteht und die hinterlegten falschen Lösungen durchfallen.

Beim ersten Besuch lädt der Browser die ganze C#-Laufzeit. Auf meinem iPhone 16 Pro dauerte der Start im Prototyp rund 14 Sekunden, am Rechner geht es deutlich schneller. Konto, Cloud-Speicher und Rangliste aus der ersten Fassung fehlen noch.

## Was ich dabei gelernt habe

Gamification ist kein Gimmick. XP, Level und Streaks machen den Unterschied zwischen „mache ich vielleicht morgen“ und „noch eine Aufgabe, dann bin ich auf Level 7“.

Anfänger brauchen andere Erklärungen. „Eine Variable ist ein typisierter Speicherplatz“ hilft niemandem, der noch nie programmiert hat, „ein beschrifteter Briefkasten“ schon eher.

Und Code gehört in ein Repo, auch wenn er nur ein Hobby ist. Die erste Fassung ist weg, die neue liegt [auf GitHub](https://github.com/arn0ld87/alexle135.de/tree/main/apps/codehack).

Wie die erste Fassung entstanden ist, steht im Beitrag [Wie ich ein C#-Lernspiel gebaut habe](/blog/csharp-trainer-fisi-browser/).
