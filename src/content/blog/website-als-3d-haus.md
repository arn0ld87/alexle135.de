---
title: 'Meine Website als 3D-Haus: das Licht ist vorher gerechnet'
metaDescription: 'Ein begehbares 3D-Haus im Browser mit three.js und Astro: warum das Licht vorher berechnet wird, was der erste Raum wiegt und was schiefging.'
summary: 'Durch meine Website kann man jetzt durchlaufen. Projekte stehen in der Werkstatt, Artikel als Bücher im Regal. Wie das im Browser läuft, was es wiegt und warum die Wände erst schwarze Punkte hatten.'
tldr: 'Das Haus zeigt dieselben Inhalte wie die Website und lädt erst nach Klick. Licht und Schatten rechnet ein Skript vorher aus, der Browser zeigt nur das Ergebnis. Der erste Raum wiegt rund 1,5 MB.'
publishedAt: 2026-12-25
format: 'Projektbericht'
tags:
  - Three.js
  - WebGL
  - Astro
  - 3D
  - Claude Code
author: Alexander Schneider
heroImage: ../../assets/blog/3d-haus-bibliothek.webp
heroImageAlt: 'Bibliothek im 3D-Haus: beleuchtetes Eichenregal mit Blogartikeln als Büchern, daneben Leiter, Sessel und Stehlampe'
faq:
  - question: 'Brauche ich das 3D-Haus, um die Website zu nutzen?'
    answer: 'Nein. Alle Inhalte stehen weiter auf den normalen Seiten. Auch die Zimmerseiten enthalten ihren Inhalt als Text, 3D kommt erst nach einem Klick dazu.'
  - question: 'Läuft das Haus auf dem Handy?'
    answer: 'Dafür ist es gebaut: Du tippst auf den Boden und gehst hin. Die Bildrate ist bisher nur auf einem Laptop gemessen und fürs Handy im Browser nachgestellt.'
  - question: 'Ist das ein echtes Haus?'
    answer: 'Nein. Grundriss, Möbel und Umgebung sind erfunden.'
---

Du kannst durch diese Website jetzt durchlaufen. Der Flur führt in fünf Zimmer: In der Werkstatt stehen meine Projekte, in der Bibliothek die Blogartikel als Bücher, und neben der Haustür hängt ein Briefkasten mit dem Kontaktformular. [Hier geht es rein](/haus/).

<img src="/images/blog/3d-haus/werkstatt.webp" width="1600" height="900" loading="lazy" decoding="async" alt="Werkstatt im 3D-Haus: Werkbänke mit Projekten als Modellen, darunter Schilder mit den Titeln" />

## Die Bedingungen

Den Code hat Claude Code geschrieben. Von mir kommen die Idee, die Zimmer, der Stil und die Regeln, an die er sich halten musste:

- Die normale Website bleibt vollständig, auch für Suchmaschinen, Screenreader und Geräte ohne WebGL.
- 3D lädt erst, wenn jemand darauf klickt.
- Der erste Raum bleibt unter 5 MB.
- Niemand muss laufen. Das Menü springt direkt in jedes Zimmer.
- Jedes Zimmer hat eine eigene Adresse, und die Zurück-Taste funktioniert.
- Ein neues Projekt erscheint, ohne dass jemand den 3D-Code anfasst.

Ohne den letzten Punkt wäre das Haus nach drei Artikeln veraltet.

## Warum das Licht vorher gerechnet wird

Weiches Licht ist teuer. Es kommt ja nicht nur aus der Lampe, es prallt auch von Boden und Wänden ab. Das für jedes Bild neu zu rechnen, wäre gerade auf dem Handy zu langsam.

Also passiert es genau einmal. Ein Skript baut die Räume auf und schickt auf der Grafikkarte Strahlen durch die Szene: erst direkt von den Lampen, dann vier Runden lang das, was Flächen zurückwerfen. Heraus kommt für jeden Raum ein Bild mit 1024 × 1024 Pixeln, in dem steht, wie hell jede Stelle ist. So eine Lichtkarte wiegt hier zwischen 47 und 99 KB.

Der Browser legt dieses Bild nur noch über die Flächen. Deshalb gibt es keine Schatten, die sich bewegen. In einem Haus, in dem sich niemand außer dir bewegt, fehlt das nicht.

<img src="/images/blog/3d-haus/wohnzimmer.webp" width="1600" height="900" loading="lazy" decoding="async" alt="Wohnzimmer im 3D-Haus: Sofa, Stehlampe und gerahmte Texte im Lampenlicht, links der Blick durch die Tür bis in die Werkstatt" />

## Möbel aus TypeScript

Keins der Möbel ist ein fertiges Modell aus dem Netz. Sessel, Serverschrank und Bücherregal bestehen aus TypeScript: Quader mit gerundeten Kanten, gedrehte Profile, Rohre entlang einer Kurve. Nur die Oberflächen von Beton, Eiche und Parkett sind Fotos, sie stammen von [Poly Haven](https://polyhaven.com/) und sind gemeinfrei (CC0).

Das hat auch einen praktischen Grund. Übliche 3D-Formate packt man mit Draco oder Meshopt klein, und beide entpacken im Browser mit WebAssembly. Dafür hätte ich die Content Security Policy lockern müssen. Also gibt es ein eigenes kleines Dateiformat, und die CSP bleibt, wie sie war.

## Neue Artikel stehen von selbst im Regal

Das Haus liest dieselben Markdown-Dateien wie die Website. Jeder Artikel wird ein Buch: Der Titel steht auf dem Rücken, die Lesezeit bestimmt die Dicke, und in jedem Fach zeigen die Bücher am Rand ihr Titelbild. Der neueste Artikel steht oben links.

In der Werkstatt läuft es genauso. Ein neues Projekt bekommt einen freien Platz auf der Werkbank seiner Kategorie, ohne eigenes Modell steht dort eine Tafel mit dem Titelbild. Ist die Bank voll, landet es auf dem Tisch in der Mitte und danach im Archivschrank.

## Schwarze Punkte an der Wand

Nach dem ersten Durchlauf mit allen Zimmern waren die Wände voller kleiner schwarzer Quadrate, auch auf Tisch und Bildschirm.

Der erste Verdacht fiel auf die Zimmerpflanzen. Ihre Blätter laufen spitz zu, und an der Spitze lagen zwei Ecken eines Dreiecks auf demselben Punkt. So ein Dreieck hat keine Fläche und damit auch keine Richtung, in die es zeigt. Die Rechnung liefert dann `NaN`, also „keine Zahl“, und jeder Strahl, der so ein Dreieck trifft, trägt das `NaN` weiter.

Nach der Korrektur an den Blättern waren die Punkte in Bibliothek und Wohnzimmer weg. Im Serverraum nicht. Da steht auch gar keine Pflanze.

Dieselben kaputten Dreiecke steckten auch in anderen gedrehten und gezogenen Teilen. Jetzt fliegen sie beim Bauen raus, egal aus welcher Form sie kommen. Und das Skript bricht ab, wenn am Ende irgendwo keine Zahl steht, statt das Bild trotzdem zu speichern.

## Was es wiegt

Gemessen mit einem Skript gegen den fertigen Build, im Fenster mit 1440 × 900 Pixeln:

| Was                                | Größe   |
| ---------------------------------- | ------- |
| Seite `/haus/` ohne 3D             | 0,41 MB |
| nach dem Klick: Flur samt three.js | 1,50 MB |
| die übrigen fünf Räume, danach     | 3,29 MB |

Der Flur steht, bevor der Rest geladen ist. Alles zusammen bleibt bei rund 5 MB, das war eigentlich nur die Grenze für den ersten Raum. Beim Laufen waren es auf meinem MacBook Air durchgehend 60 Bilder pro Sekunde.

## Was noch nicht geht

Auf einem echten Handy ist die Bildrate noch nicht gemessen, nur im Browser mit gebremstem Prozessor nachgestellt. Ob ein älteres Gerät mithält, weiß ich nicht. Wird es zu langsam, senkt das Haus von selbst die Auflösung.

Der Serverraum zeigt mein Setup nur grob. Hostnamen und Adressen stehen da absichtlich nicht.

Und wer die Möbel umstellt, muss das Licht neu rechnen lassen. Für alle sechs Räume dauert das auf meinem MacBook gut zwölf Minuten.

Der Code liegt [auf GitHub](https://github.com/arn0ld87/alexle135.de), die Begründung zum Aufbau steht in der [ADR 0010](https://github.com/arn0ld87/alexle135.de/blob/main/docs/adr/0010-begehbares-3d-haus.md).
