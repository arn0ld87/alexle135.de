---
title: 'Linux-Befehle lernen – Wie ich das Terminal endlich verstanden habe'
summary: 'Linux lernst du beim Tippen. Warum ich dafür die Terminal Missionen gebaut habe, was heute darin steckt und wie du damit übst. Echtes Alpine Linux im Browser, ohne Installation.'
publishedAt: 2025-11-19
updatedAt: 2026-12-28
tags:
  - Linux
  - Tutorial
  - DevOps
  - Anfänger
heroImage: ../../assets/blog/motiv-terminal.webp
heroImageAlt: 'Ausgeschaltetes altes Röhrenterminal mit Tastatur auf einer dunklen Werkbank.'
author: Alexander Schneider
---

## Das Problem mit Linux-Tutorials

Ein bisschen Linux konnte ich schon vor der Umschulung, im kleinen Umfeld kam ich zurecht. Trotzdem war klar: **Ich muss das Terminal richtig lernen.** Aber wie?

YouTube-Tutorials? Zu lang. Dokumentation? Zu trocken. Bücher? Copy-Paste funktioniert nicht aus einem Buch.

Das eigentliche Problem: **Du kannst Linux nicht aus Büchern oder Videos lernen – du musst es tippen.**

Aber dann kommt die Angst: "Was wenn ich mit `rm -rf` ausversehen wichtige Dateien lösche?" Oder: "Ich hab keinen Linux-Server zum Üben."

Genau deshalb habe ich Terminal Missionen gebaut.

## Was sind Terminal Missionen?

> **Aktualisiert am 28.12.2026.** Dieser Artikel beschrieb die erste Fassung mit sechs Tracks zu Linux, Docker und Git in einer nachgebauten Shell. Die gibt es nicht mehr. Unten steht, was heute läuft.

Heute ist daraus ein Linux-Krimi geworden. Im Browser läuft ein echtes Alpine Linux in einem Emulator. Du übernimmst einen Server, auf dem nachts Dateien verschwinden, und findest mit normalen Linux-Befehlen heraus, warum.

So funktioniert's:

1. Episode 0 zeigt dir die Bedienung
2. Du liest, was auf dem Server schiefläuft
3. Du untersuchst und reparierst es im Terminal
4. Geprüft wird, ob das Problem weg ist, egal mit welchem Befehl

Du brauchst keine Installation und kein Konto. Kaputt machen kannst du nichts, das Linux läuft nur in deinem Browser-Tab.

[→ Direkt ausprobieren](/projekte/terminal-missionen/app/)

## Für wen ist das?

### Du bist FISI-Azubi oder IT-Umschüler?

Ich auch. Seit Juni 2025 mache ich die FISI-Umschulung am BFW Leipzig. In der Berufsschule hörst du Begriffe wie `chmod`, `grep`, `docker ps` – aber hast keinen Server zum Üben.

Bei den Terminal Missionen läuft das Linux direkt im Browser. Du kannst parallel zur Berufsschule üben, ohne dass du eine VM installieren musst.

**Tipp:** Schau auch in meinen [KI-Tools Guide für FISI-Umschüler](/blog/ki-tools-fisi-umschulung-2025/) – da zeige ich, welche Tools mir beim Lernen helfen.

### Du willst DevOps lernen?

Docker, Kubernetes, CI/CD – das alles baut auf Linux-Grundlagen auf. Bevor du komplexe Deployments machst, **musst du das Terminal verstehen**.

Der „Erste Tag“ fängt bei null an. Danach geht es um volle Platten, Rechte, Logins, Cronjobs und Git.

**Weiterlesen:** Wenn du Docker auf einem echten Server installieren willst, schau in meinen [Docker Ubuntu Setup Guide](/blog/docker-ubuntu-setup/).

### Du bist Quereinsteiger?

YouTube-Tutorials sind dir zu lang und Dokumentationen zu kompliziert? Verstehe ich. Hier hast du nach der Einführung sofort ein Problem vor dir, das gelöst werden will.

## Was in den Episoden drankommt

| Nr  | Titel                        | Darum geht's                                       |
| --- | ---------------------------- | -------------------------------------------------- |
| 0   | Erster Tag                   | Bedienung, Notizen, Übergabe                       |
| 1   | Platte voll                  | Platzfresser finden und freiräumen                 |
| 2   | Skript startet nicht         | Ausführungsrechte, Dienst neu starten              |
| 3   | Fremder Login                | Logins prüfen, Angreifer aussperren                |
| 4   | Konto sperren, Spur sichern  | Befehlsgeschichte sichern, Konto sperren           |
| 5   | Commit von „unbekannt“       | Git-Historie lesen, Commits zurücknehmen           |
| 6   | Mysteriöser Cronjob          | Cronjobs und Prozesse                              |
| 7   | Gelöschte Konfig             | Konfig aus Git zurückholen, fremden Branch löschen |
| 8   | Finale: Wer steckt dahinter? | Agent stoppen, Auftraggeber sichern                |

Docker kommt darin nicht vor. Dafür nimmst du besser eine eigene Maschine und die [Docker-Anleitung für Ubuntu](/blog/docker-ubuntu-setup/). Für CMD und PowerShell gibt es die [Windows Terminal Missionen](/projekte/windows-terminal-missionen/).

## Warum keine YouTube-Tutorials?

YouTube hilft – aber ich hab gemerkt: **Passiv zuschauen ≠ Verstehen**.

Du schaust 30 Minuten zu, nickst, denkst "macht Sinn" – und eine Woche später hast du's vergessen.

Mit Terminal Missionen tippst du selbst. Du machst Fehler. Du probierst nochmal. **Und genau so lernst du es wirklich.**

## Wie du effektiv lernst

### 1. Starte mit den Basics

Auch wenn es simpel aussieht: **Fang mit Episode 0 an**. Da lernst du die Bedienung, und die brauchst du in jeder weiteren Episode.

### 2. Nutze Tipps nur als letzte Option

Es gibt Tipps, wenn du festhängst. Aber: **Versuch erst selbst die Lösung zu finden**. Fehler machen ist Teil des Lernprozesses.

### 3. Wiederhole nach einer Woche

Nach einer Woche: Mach die Episode nochmal. **Schaffst du sie ohne Tipps?** Wenn ja – sitzt. Wenn nein – üb nochmal.

### 4. Mach's parallel in einem echten Terminal

Öffne parallel ein echtes Terminal (WSL, Linux-VM, oder SSH) und **probier die gleichen Befehle dort aus**. Lies vorher, was sie tun, denn auf deinem eigenen System gibt es kein Zurücksetzen.

## Häufige Fragen

### Kostet das was?

Nein. 100% kostenlos. Kein Account, kein Paywall.

### Muss ich was installieren?

Nein. Läuft komplett im Browser.

### Funktioniert's auf dem Handy?

Technisch ja, aber: **Terminal-Befehle auf Handy-Tastaturen tippen ist… mühsam.** Empfehle eine richtige Tastatur.

### Was wenn ich einen Fehler mache?

Nichts Schlimmes. Das Linux läuft abgeschottet in deinem Browser-Tab, dein Rechner bekommt davon nichts mit.

### Gibt's Zertifikate?

Nein. Terminal Missionen ist ein **Learning-Tool**, kein Zertifikatsprogramm. Der Fokus liegt auf **praktischem Verständnis**.

### Wie geht es danach weiter?

Mit [Staffel 2](/projekte/linux-krimi-staffel-2/). Die ist schwerer und geht in Richtung Sicherheit.

Hast du Wünsche? [Schreib mir](/kontakt/)

## Technologie dahinter

Im Browser läuft [v86](https://github.com/copy/v86), ein x86-Emulator in WebAssembly. Darin startet ein eigenes Alpine-Image, das Terminal zeichnet xterm.js. `ls` oder `grep` sind also die echten Programme.

Die VM hat kein Netzwerk und keine Verbindung zu deinem Rechner. Wie es gebaut ist, steht auf der [Projektseite](/projekte/terminal-missionen/).

## Weitere Lernressourcen

Terminal Missionen ist gut für interaktive Basics. Wenn du tiefer einsteigen willst:

- **[Linux Befehle für Einsteiger](/blog/linux-befehle-fuer-einsteiger/)** – Mein Guide zu den wichtigsten Kommandos
- **[The Linux Command Line](http://linuxcommand.org/tlcl.php)** – Kostenloses Buch
- **[Docker Docs](https://docs.docker.com/)** – Offizielle Doku
- **[Pro Git Book](https://git-scm.com/book/de/v2)** – Git auf Deutsch

## Mein Fazit

Ich hab Linux nicht aus Büchern gelernt. Nicht aus YouTube-Videos. **Ich hab's gelernt, indem ich es gemacht habe.**

Terminal Missionen ist das Tool, das ich mir gewünscht hätte, als ich angefangen habe.

Keine Installation. Kein Risiko. Einfach loslegen.

[→ Zur Terminal Missionen App](/projekte/terminal-missionen/app/)

---

**Über mich:** Ich bin Alexander, mache seit Juni 2025 die FISI-Umschulung am BFW Leipzig. Ich baue Tools, die mir (und hoffentlich dir) beim Lernen helfen. Mehr Projekte: [alex-schneider.dev](/projekte/)
