---
title: '3D-Haus: diese Website zum Durchlaufen'
category: Web
summary: 'Jeder Bereich dieser Website ist ein Zimmer: Projekte stehen in der Werkstatt, Blogartikel als Bücher im Regal, Post kommt in den Briefkasten. Läuft im Browser, mit Maus, Tastatur oder Finger.'
tags:
  - Three.js
  - WebGL
  - Astro
  - 3D
techStack: ['three.js', 'TypeScript', 'Astro', 'WebGL 2']
meinTeil: 'Von mir kommen die Idee, die Zimmer, der Stil und die Bedingungen: Die normale Website bleibt vollständig, 3D lädt erst nach Klick, und niemand muss laufen. Den Code hat Claude Code danach geschrieben.'
heroImage: ../../assets/projects/3d-haus.webp
heroImageAlt: 'Werkstatt im 3D-Haus: Werkbank aus Eiche mit Projekten als Modellen, davor Schilder mit den Titeln, darüber eine Werkzeugwand'
publishedAt: 2026-12-25
status: in-progress
appUrl: /haus/
appLabel: Haus betreten
repoUrl: https://github.com/arn0ld87/alexle135.de
objekt: hausmodell
---

## Was das ist

Unter [/haus/](/haus/) steht diese Website noch einmal als Haus. Der Flur verteilt auf fünf Zimmer:

| Zimmer                            | Inhalt                             |
| --------------------------------- | ---------------------------------- |
| [Werkstatt](/haus/werkstatt/)     | Projekte, jedes als eigenes Modell |
| [Serverraum](/haus/serverraum/)   | Homelab und Infrastruktur          |
| [Bibliothek](/haus/bibliothek/)   | Blogartikel als Bücher im Regal    |
| [Wohnzimmer](/haus/wohnzimmer/)   | Über mich                          |
| [Briefkasten](/haus/briefkasten/) | Kontaktformular neben der Haustür  |

Das Haus ist erfunden. Es gibt weder den Grundriss noch die Möbel in echt.

## Bedienung

Am Rechner läufst Du mit WASD und schaust Dich mit der Maus um, am Handy tippst Du auf den Boden. Das Menü springt direkt in jedes Zimmer. Jedes Zimmer hat eine eigene Adresse, und die Zurück-Taste des Browsers funktioniert.

Alles, was im Haus steht, steht auch als normaler Text auf der Seite darunter. Wer kein WebGL hat, JavaScript abschaltet oder einen Screenreader nutzt, verpasst keinen Inhalt.

## Wie es gebaut ist

Räume und Möbel sind TypeScript, das ein Skript in fertige Dateien rechnet, samt Licht und Schatten. Der Browser zeigt sie nur noch an. Projekte und Artikel liest das Haus aus denselben Dateien wie die Website. Ein neuer Artikel steht nach dem nächsten Deploy von selbst im Regal.

Wie das mit dem Licht funktioniert und was dabei schiefging, steht im [Blogartikel zum Haus](/blog/website-als-3d-haus/).

## Stand und Grenzen

Die Bildrate ist auf einem Laptop gemessen, das Handy bisher nur im Browser nachgestellt. Schatten bewegen sich nicht, weil sie vorher berechnet sind. Und für einen neuen Raum muss das Licht neu gerechnet werden, dafür braucht es einen Rechner mit Grafikkarte.
