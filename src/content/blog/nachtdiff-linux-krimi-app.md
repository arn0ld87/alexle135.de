---
title: 'NACHTDIFF: ein Linux-Krimi als App für Mac und Windows'
metaDescription: 'Linux lernen als Krimi: In NACHTDIFF sicherst du auf einem echten Alpine Linux Beweise. Kostenlos für Mac und Windows, offline und ohne Konto.'
summary: 'Um 03:12 Uhr schreibt jemand die Kaffeekasse um, und du sollst beweisen, wer. NACHTDIFF ist Staffel 2 meines Linux-Krimis als App. Du tippst echte Befehle in ein echtes Linux, das auf deinem Rechner läuft und kein Netz hat.'
tags:
  - Linux
  - Lernspiel
  - Terminal
  - macOS
  - Windows
heroImage: ../../assets/blog/nachtdiff-terminal.webp
heroImageAlt: 'NACHTDIFF: links die Episoden 0 bis 7, in der Mitte das Terminal mit zwei verschiedenen Beträgen für dieselbe Buchung, rechts der Auftrag'
publishedAt: 2026-12-28
draft: false
faq:
  - question: Was kostet NACHTDIFF?
    answer: Nichts. Es gibt auch kein Konto und keine Käufe in der App.
  - question: Brauche ich Linux-Vorkenntnisse?
    answer: Nein. In Episode 0 stehen die Befehle dabei. In Episode 1 bis 3 klappst du Hinweise auf, der letzte nennt den Befehl. Ab Episode 4 gibt es höchstens noch einen Hinweis je Schritt.
  - question: Kann ich meinen Rechner damit kaputt machen?
    answer: Die Befehle laufen in einer virtuellen Maschine. Sie hat keinen Netzzugang und keinen Zugriff auf deine Mac- oder Windows-Ordner.
---

Juri legt dir einen zerknitterten Bon auf die Tastatur. Für Timos Kaffee stehen da fünfzig Cent. Im unterschriebenen Abendabschluss sind es zwei Euro fünfzig, und in der Blechkasse stimmt der Betrag. Um 03:12 Uhr hat jemand die Liste neu geschrieben.

So fängt NACHTDIFF an. Das ist Staffel 2 meines Linux-Krimis, als App für Mac und Windows.

<figure>
<video controls playsinline preload="none" width="1280" height="720" poster="/media/nachtdiff/poster-a0ab560a.webp" aria-label="Video: NACHTDIFF in 27 Sekunden" class="aspect-video w-full rounded-[var(--radius-media)]">
<source src="/media/nachtdiff/nachtdiff-720-8c438c16.mp4" type="video/mp4" />
<a href="/media/nachtdiff/nachtdiff-720-8c438c16.mp4">Video öffnen</a>
</video>
<figcaption class="ds-fact py-3">27 Sekunden, nur Geräusche, keine Sprache. Zu sehen ist die Oberfläche der Windows-Fassung.</figcaption>
</figure>

## Was du da spielst

Du sitzt als Neuling in der Nachtschicht der Rechenwerk Ostwind GmbH und hast ein Konto namens `azubi`. Auf dem Server passieren Dinge, die niemand bestellt haben will. Du sollst herausfinden, was los war, und es beweisen.

Dafür gibt es ein Terminal, und dahinter läuft ein echtes Alpine Linux. Keine Auswahlfelder, die nur so tun: `grep`, `ls`, `sudo`, Pipes und Umleitungen machen, was sie auf einem Server auch machen.

In Episode 0 vergleichst du zum Beispiel die Kassenliste mit ihrer Sicherung:

```bash
cd /srv/rechenwerk/uebung
grep 04-15 *
```

Zwei Dateien, dieselbe Buchung, zwei Beträge. Wer das war, steht damit noch nicht fest.

## Erst sichern, dann reparieren

Am liebsten würde man die Sicherung sofort zurückspielen. Dann ist die Kasse wieder richtig und der Beweis weg.

Deshalb schreibst du die Ausgabe zuerst in eine Datei unter `~/belege/`. Die App liest nach, was drinsteht. Passt der Inhalt, erkennt sie den Beleg an. Danach darfst du reparieren und am Ende jemanden beschuldigen. Ohne Belege aus beiden Spuren nimmt sie den Vorwurf nicht an.

<img src="/images/blog/nachtdiff/aktenwand.webp" width="1600" height="900" loading="lazy" decoding="async" alt="Aktenwand in NACHTDIFF: ein anerkannter Beleg aus Episode 0 mit den beiden Zeilen aus Kassenliste und Sicherung" />

Diese Reihenfolge ist das Wichtigste, was du aus dem Spiel mitnimmst. Bei einem echten Vorfall gilt sie genauso.

## Acht Fälle, und was du dabei übst

| Episode                           | Damit arbeitest du                                             |
| --------------------------------- | -------------------------------------------------------------- |
| 0 · Nachtschicht                  | `ls -l`, `grep`, `cp`, Ausgaben in Dateien umleiten            |
| 1 · Zu viele Rechte               | `sudo`-Regeln, Dateirechte, `find -perm`, Audit-Log            |
| 2 · Der Prozess, der nicht stirbt | `ps`, `crontab`, Prozesse beenden, die von allein wiederkommen |
| 3 · Die Lücke im Log              | Logs vergleichen, mit `cut`, `sort` und `uniq -c` zählen       |
| 4 · Der falsche Anhang            | Tabellen gegen eine Freigabe prüfen, Änderungsverlauf lesen    |
| 5 · Der letzte Export             | Prüfsummen mit `sha256sum`, Dateien in Quarantäne verschieben  |
| 6 · Zwei Uhren                    | Ortszeit und UTC in eine Reihenfolge bringen                   |
| 7 · Die Übergabe                  | Belegtes von Vermutungen trennen und den Fall übergeben        |

Mehr verrate ich zu den Fällen nicht.

In Episode 2 und ab Episode 4 gibt es außerdem einen Linux-Desktop, direkt im Fenster der App. Mit Dateimanager, Texteditor und Bildbetrachter findest du dort Spuren, für die das Terminal unpraktisch ist.

<img src="/images/blog/nachtdiff/linux-desktop.webp" width="1600" height="900" loading="lazy" decoding="async" alt="Der Linux-Desktop aus Episode 2 im Fenster von NACHTDIFF, mit geöffnetem Dateimanager" />

## App oder Browser?

Staffel 2 kannst du auch [im Browser spielen](/projekte/terminal-missionen/app/staffel-2/), ohne etwas zu laden. Zum Reinschnuppern reicht das.

Die App hat drei Vorteile. Sie braucht nach dem Download kein Internet mehr, sie läuft in ihrem eigenen Fenster statt zwischen zwanzig Tabs, und die Einsätze sind gesprochen. Den Text dazu kannst du mitlesen. Die Porträts der Verdächtigen sind mit KI erzeugt, die Leute gibt es nicht.

<!-- STAND BROWSERFASSUNG: Absatz anpassen, sobald im Browser weitere Episoden laufen. -->

Die ganze Staffel, Episode 0 bis 7, läuft auch im Browser. Die App brauchst du dafür also nicht, sie spielt aber ohne Internet und mit gesprochenen Einsätzen. Episode 0 erzählt dort einen anderen Fall, du kannst also beide spielen.

## Laden und starten

Die drei Pakete für Mac mit Apple-Chip, Mac mit Intel und Windows stehen auf der [Projektseite](/projekte/linux-krimi-staffel-2/#als-app-laden), zusammen mit den Voraussetzungen. Installieren musst du nichts: ZIP entpacken, App öffnen.

Beim ersten Start warnt dein System, weil die App nicht signiert ist. Auf dem Mac hilft ein Befehl im Terminal:

```bash
xattr -dr com.apple.quarantine /pfad/zu/NACHTDIFF.app
```

Er nimmt der App die Markierung weg, mit der macOS Downloads kennzeichnet. Mach das nur bei Programmen, deren Quelle du kennst. Unter Windows klickst du auf „Weitere Informationen“ und dann auf „Trotzdem ausführen“.

Danach braucht das Linux einen Moment zum Hochfahren. Dann blinkt der Cursor, und du bist dran.

Wie die Mac-Fassung gebaut ist und was auf dem iPhone anders läuft, steht im [Artikel zur nativen App](/blog/linux-krimi-mac-iphone/). Fehler meldest du am besten als [Issue auf GitHub](https://github.com/arn0ld87/Linux-Krimi-Win-und-Mac/issues).
