---
title: 'Ein Linux-Krimi · Staffel 2 · Rechenwerk Ostwind'
category: Web
summary: 'Du prüfst als Junior-Pentester die Server der Rechenwerk Ostwind GmbH, findest die Spuren eines Eindringlings und beweist mit selbst gesicherten Belegen, wer es war. Alles in einem echten Alpine Linux. Die ganze Staffel läuft im Browser und als App für Mac und Windows.'
tags:
  - Linux
  - Security
  - Lernspiel
techStack: ['v86', 'Alpine Linux', 'xterm.js', 'React 19', 'TypeScript', 'Astro', 'Xorg', 'Openbox']
role: 'Konzept, Ermittlungs-Engine & Episodendesign'
meinTeil: 'Ich habe die Ermittlungs-Engine mit Spuren, Belegen und Vorwurf gebaut, die Prüfung über mission-agent auf den VM-Zustand gelegt, das Alpine-Image gebaut und den Einsatzrahmen mit echtem sudo-Protokoll entworfen.'
frameLabel: 'Titelkarte · Staffel 2 · Episoden 0–7'
heroImage: ../../assets/blog/linux-krimi-probelauf-mac.webp
heroImageAlt: 'Staffel 2 im Terminal: links die Episodenliste, in der Mitte die Shell, rechts die Akte.'
ogImage: /missions/trailer/titelkarte-og-fd7f7d14.jpg
trailer:
  src: /missions/trailer/trailer-1080-0a602062.mp4
  srcKlein: /missions/trailer/trailer-720-89a712a0.mp4
  poster: /missions/trailer/titelkarte-b62674e8.jpg
  untertitel: /missions/trailer/untertitel-076b19d3.vtt
  seite:
    titel: 'Trailer: Linux-Krimi Staffel 2, Rechenwerk Ostwind'
    beschreibung: 'Trailer zu Staffel 2 des Linux-Krimis, 71 Sekunden: drei Verdächtige, ein Kaffeeautomat und ein Server, auf dem du beweisen musst, wer lügt.'
    text: 'Bei der Rechenwerk Ostwind GmbH rechnet nachts die Kaffeekasse, und keiner will es gewesen sein. Du bekommst ein Testkonto, sicherst Belege und musst deinen Verdacht beweisen. Die Staffel ist komplett: Spielbar sind Episode 0 bis 7.'
    hochgeladen: '2026-10-25T15:38:58+01:00'
    dauer: PT1M11S
  textfassung:
    - 'Erzähler: Jede Firma hat Geheimnisse. Die meisten liegen auf einem Server. Rechenwerk Ostwind, eine ganz normale Firma mit einer ganz normalen Kaffeekasse.'
    - 'Margit: Du prüfst alles. Aber nur, was im Einsatzrahmen steht.'
    - 'Timo: Ich hab da nix verstellt. Glaub ich.'
    - 'Erzähler: Drei Menschen, ein Kaffeeautomat, und irgendwer lügt.'
    - 'Erzähler: Erster Einsatztag, Testkonto azubi. Dein Auftrag: herausfinden, was auf diesem Server wirklich passiert. Mit echtem Linux, direkt im Browser.'
    - 'Erzähler: Diesmal sammelst du Belege, jede Spur in deiner Reihenfolge. Und wenn du jemanden verdächtigst, musst du es beweisen.'
    - 'Erzähler: Eine Kaffeekasse, die nachts rechnet. Eine Regel, die niemand gesetzt haben will. Und das ist erst der Anfang.'
    - 'Erzähler: Ein Linux-Krimi, Staffel 2. Jetzt im Browser.'
appVideo:
  src: /media/nachtdiff/nachtdiff-720-8c438c16.mp4
  poster: /media/nachtdiff/poster-a0ab560a.webp
  titel: 'Video: NACHTDIFF, die App zu Staffel 2, in 27 Sekunden'
  hinweis: 'NACHTDIFF, die App zu Staffel 2. 27 Sekunden, nur Geräusche, keine Sprache. Aufgenommen in der Windows-Fassung.'
publishedAt: 2026-10-25
landingpage:
  titel: 'Ein Linux-Krimi · Staffel 2 · Rechenwerk Ostwind'
  beschreibung: 'Linux-Krimi zum Selberspielen: Du sicherst Belege in einem echten Alpine Linux und beweist, wer lügt. Im Browser oder als App für Mac und Windows.'
  einstieg: 'Du prüfst die Server der Rechenwerk Ostwind GmbH, findest die Spuren eines Eindringlings und beweist mit gesicherten Belegen, wer es war. In einem echten Linux, im Browser oder als App.'
  starthinweis: 'Am besten spielst du am Rechner mit Tastatur. Der Start dauert etwa eine halbe Minute, bei Episode 2 und 4 auch zwei Minuten.'
  nebenlink:
    label: 'Als App laden'
    href: '#als-app-laden'
status: in-progress
featured: true
appUrl: '/projekte/terminal-missionen/app/staffel-2/'
appLabel: 'Staffel 2 spielen'
objekt: akte
---

## Was das ist

Die Rechenwerk Ostwind GmbH, ein Systemhaus mit vierzig Leuten, bestellt einen Pentest. Routinemäßig, sagt die Geschäftsführerin Margit Ostwind. Du bekommst ein Testkonto namens `azubi`, einen schriftlichen Einsatzrahmen und einen Server. Schnell wird klar: Jemand war schon vor dir drin. Der Admin Timo Kessler hat alle Schlüssel, die Freelancerin Nadia Brem hat Fernwartungszugang, und Margit selbst kennt die Passwörter. Drei Verdächtige, und einer von ihnen lügt.

Staffel 2 des Linux-Krimis ist keine Aufgabenliste, sondern eine Ermittlung. Du tippst echte Linux-Befehle in einem echten Alpine Linux, das direkt in deinem Browser-Tab läuft. Du verfolgst Spuren in der Reihenfolge, die du für richtig hältst, sicherst Belege als Dateien in `~/belege/` und erhebst am Ende einen Vorwurf. Der muss halten: Das Spiel prüft ihn gegen das, was wirklich auf dem Server liegt.

Wer Staffel 1 kennt, ist im Vorteil, gesperrt ist für Neue aber nichts. Alle Daten im Spiel sind erfunden, Firma, Personen, Logs und Zugangsdaten.

[Staffel 2 „Rechenwerk Ostwind“ im Browser spielen →](/projekte/terminal-missionen/app/staffel-2/)

## Als App laden

Die App heißt NACHTDIFF und ist kostenlos. Das spricht für sie:

- Sie läuft nach dem Download ohne Internet.
- Sie hat ihr eigenes Fenster, abseits deiner Browser-Tabs.
- Die Einsätze sind gesprochen, mit Text zum Mitlesen.

Sie enthält die ganze Staffel, Episode 0 bis 7. Im Browser laufen inzwischen ebenfalls alle Episoden. Ein Konto brauchst du nirgends.

| System                  | Download                                                                                                                        | Du brauchst                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Mac mit Apple-Chip      | [ZIP (192 MB)](https://github.com/arn0ld87/Linux-Krimi-Win-und-Mac/releases/latest/download/NACHTDIFF-Staffel2-macOS-arm64.zip) | macOS 15 oder neuer              |
| Mac mit Intel-Prozessor | [ZIP (206 MB)](https://github.com/arn0ld87/Linux-Krimi-Win-und-Mac/releases/latest/download/NACHTDIFF-Staffel2-macOS-x64.zip)   | macOS 15 oder neuer              |
| Windows                 | [ZIP (366 MB)](https://github.com/arn0ld87/Linux-Krimi-Win-und-Mac/releases/latest/download/NACHTDIFF-Staffel2-Windows-x64.zip) | Windows 10 oder 11, 64 Bit (x64) |

Installieren musst du nichts. Die Apps sind aber nicht signiert, deshalb warnt dein System beim ersten Start:

- **Mac:** ZIP entpacken und einmal diesen Befehl im Terminal ausführen, mit dem Pfad zu deiner App. Danach startet sie normal.

  ```bash
  xattr -dr com.apple.quarantine /pfad/zu/NACHTDIFF.app
  ```

- **Windows:** ZIP vollständig entpacken und `NACHTDIFF.exe` starten. Dann „Weitere Informationen“ und „Trotzdem ausführen“.

Alle Dateien liegen beim [Release auf GitHub](https://github.com/arn0ld87/Linux-Krimi-Win-und-Mac/releases/latest), der Quellcode der Mac-App im Repository [Linux-Krimi-Mac](https://github.com/arn0ld87/Linux-Krimi-Mac). Was dich im Spiel erwartet, steht im [Artikel zu NACHTDIFF](/blog/nachtdiff-linux-krimi-app/).

## Wie eine Episode abläuft

Der Pager bringt einen Auftrag, und der Schauplatz öffnet sich. Du wählst eine Spur, liest, filterst und vergleichst im Terminal und legst Belege ab. Die Aktenwand zeigt, was in `~/belege/` wirklich liegt. Dann erhebst du den Vorwurf: eine Person, dazu die Belege, die ihn tragen. Ein falscher oder unbelegter Vorwurf hat Folgen in der Geschichte, führt aber nie in eine Sackgasse.

Hilfe gibt es nur auf Abruf: Werkzeugkasten, `erklaer` und drei Tippstufen. Auch mit der Lösung musst du den Beleg selbst anlegen.

Dazu kommt der Einsatzrahmen. Er legt fest, was du anfassen darfst und was nicht. Wer ihn verletzt, spürt das in der Geschichte, denn `sudo` schreibt mit.

## Die Episoden

Der Start dauert im Browser etwa eine halbe Minute, bei Episode 2 und 4 auch zwei Minuten.

| Nr  | Titel                         | Darum geht's                                                                                             |
| --- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| 0   | Probelauf                     | Ansicht, Beleg, Aktenwand und Vorwurf an einem leichten Fall; `cat`, `cp`, `ls -l`                       |
| 1   | Zu viele Rechte               | Ein fremder `sudo`-Eintrag: `sudoers` lesen, mit `find -perm` Rechte prüfen, Logzeilen mit `grep` finden |
| 2   | Der Prozess, der nicht stirbt | Etwas läuft, das niemand gestartet haben will, und kommt zurück; `ps`, `pkill`, `crond`, `crontab`       |
| 3   | Die Lücke im Log              | Eine Zeitlinie aus Logs bauen, bis auffällt, was fehlt; `awk`, `cut`, `sort`, `uniq -c`                  |
| 4   | Der falsche Anhang            | Einen Export mit seiner schriftlichen Freigabe vergleichen; `head`, `grep`, `nano`                       |
| 5   | Der letzte Export             | Klären, ob Daten das Haus verlassen haben; `sha256sum`, `cp`, `mv`                                       |
| 6   | Zwei Uhren                    | Ortszeit und UTC in eine Reihenfolge bringen; `grep`, `nano`, `sort`                                     |
| 7   | Die Übergabe                  | Das Finale: ein Bericht, in dem nur steht, was belegt ist; `cp`, `head`, `nano`                          |

Alle acht laufen im Browser, die App enthält sie ebenfalls. Episode 0 ist in beiden derselbe Fall. Die App erzählt ihn ausführlicher, mit zum Teil anderen Figuren, und nennt ihn „Nachtschicht“. Episode 2 ist die erste mit Bildschirm: Dort läuft im Gast-Linux eine grafische Oberfläche, und manches erfährst du nur, indem du es dir ansiehst.

## Was du dabei lernst

Es geht um die Handgriffe, mit denen man einem Server auf die Spur kommt: Dateirechte und Eigentümer lesen, nach verdächtigen Rechten suchen, Logs filtern und zählen, Prozesse finden und beenden, Cron-Listen verwalten. Dazu eine Arbeitsweise, die nicht nur im Spiel zählt: Eine Aussage über ein System braucht einen Beleg, und ein Beleg hält fest, was wirklich da ist.

## Wie es gebaut ist

Die Technik trägt Staffel 1 weiter. Im Browser läuft [v86](https://github.com/copy/v86), ein x86-Emulator in WebAssembly, darin ein Alpine-Image mit 128 MB Speicher. Das Terminal ist xterm.js an der ersten seriellen Schnittstelle, an der zweiten hängt `mission-agent`, der in der VM als root Episoden einrichtet und prüft. Die Oberfläche ist React 19 mit TypeScript in einer Astro-Seite. Für Episoden mit Bildschirm laufen im Gast-Linux Xorg und Openbox.

```text
Browser (React, xterm.js, Ansichten)
  ├── ttyS0 ── Shell der Spielenden (azubi)
  └── ttyS1 ── mission-agent (root): setup, verify, Abfragen
                    │
              Alpine Linux in v86
```

Geprüft wird der Zustand, nie der Befehl. Ob ein Beleg mit `grep`, `awk` oder von Hand entsteht, ist egal; gezählt wird sein Inhalt. Ansichten wie die Aktenwand zeigen nur echten VM-Zustand mit den Rechten des Spielerkontos und ändern nichts. Den Systemzustand ändert allein das Terminal.

Die Apps bringen ihre eigene virtuelle Maschine mit: auf dem Mac über Apples Virtualization.framework, unter Windows über QEMU.

Es gibt kein Backend und kein Konto, der Fortschritt der Browser-Fassung bleibt im Browser. Die Seite ist auf dem Desktop ausgelegt; auf Mobilgeräten ist sie spielbar, aber nicht dafür optimiert.

## Mein Teil

- Die Ermittlungs-Engine: ein reiner Zustandsautomat für Spuren, Belege und Vorwurf, ohne DOM und ohne Uhr, damit er sich ohne VM testen lässt.
- Die Prüfung über `mission-agent`: Nach jedem Befehl laufen die Prüfungen aller offenen Schritte gebündelt in einem Durchgang gegen den echten Zustand der VM.
- Das Alpine-Image, das ich selbst baue und hoste, mit Xorg und Openbox für die Episoden mit Bildschirm.
- Der Einsatzrahmen mit echtem `sudo`-Protokoll: Wer eine Grenze überschreitet, hinterlässt eine Logzeile, die später gegen ihn spricht.
- Das Episodendesign: Geschichte, Verdächtige, Spuren und Belege, so gebaut, dass jede Episode Linux-Handgriffe verlangt und kein Rätsel allein im Raten liegt.
- Der Trailer mit Sprache, den ich nach den gleichen Regeln wie den von Staffel 1 für das Web kodiert habe.

Staffel 1 steht auf einer eigenen Projektseite: [Ein Linux-Krimi: Fall Kehrwoche](/projekte/terminal-missionen/).
