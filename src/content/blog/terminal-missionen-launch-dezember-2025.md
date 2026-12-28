---
title: 'NEU: Terminal Missionen – Linux lernen direkt im Browser'
metaDescription: 'Linux-Befehle direkt im Browser üben: Rückblick auf die erste Fassung der Terminal-Missionen vom Dezember 2025 und was daraus geworden ist.'
summary: 'Die Ankündigung der ersten Terminal-Missionen vom Dezember 2025. Die Tracks zu Linux, Docker und Git gibt es nicht mehr, heute läuft dort ein Linux-Krimi in einem echten Alpine Linux.'
publishedAt: 2025-12-04
updatedAt: 2026-12-28
tags:
  - Linux
  - Terminal
  - Tutorial
  - Neuigkeiten
  - FISI
  - WebContainer
heroImage: ../../assets/blog/motiv-terminal.webp
heroImageAlt: 'Ausgeschaltetes altes Röhrenterminal mit Tastatur auf einer dunklen Werkbank.'
author: Alexander Schneider
---

> **Aktualisiert am 28.12.2026.** Das ist die Ankündigung vom Dezember 2025. Die Missionen von damals, auch Docker, Git und die CTF-Aufgaben, sind nicht mehr online. An ihrer Stelle läuft der [Linux-Krimi](/projekte/terminal-missionen/).

## 🚀 Was gibt's Neues auf alexle135.de?

Ich freue mich riesig, euch heute mein größtes Projekt vorzustellen: **Terminal Missionen** – eine interaktive Lernplattform für Linux, Docker und Git.

Das Besondere: **Das Terminal läuft direkt in deinem Browser.** Keine VM installieren, kein Server mieten – einfach Browser öffnen und loslegen.

[→ Zur heutigen Fassung, dem Linux-Krimi](/projekte/terminal-missionen/app/)

## Warum ich das gebaut habe

Als FISI-Umschüler am BFW Leipzig kenne ich das Problem: In der Berufsschule hörst du ständig von `ls`, `grep`, `chmod` – aber wo übst du das?

**Die klassischen Optionen:**

- YouTube-Tutorials anschauen: Copy-Paste lernt nichts
- VM aufsetzen: Zeitaufwändig, kann schiefgehen
- Cloud-Server mieten: Kostet Geld
- Auf dem eigenen System experimentieren: Angst vor `rm -rf`

**Meine Lösung:** Eine sichere Sandbox im Browser, in der du Befehle tippst und sofort Feedback bekommst.

## Was damals drinsteckte

### Tutorial-Missionen in 3 Kategorien

**🐧 Linux:**

- Linux Grundlagen (5 Min) – `whoami`, `pwd`, `ls`, `mkdir`, `cat`
- Dateiverwaltung (8 Min) – `cp`, `mv`, `rm`, `touch`, `chmod`
- Hidden Treasure Hunt (15 Min) – Versteckte Dateien finden mit `grep` und `base64`
- Log Detective (20 Min) – Server-Logs analysieren
- Privilege Escalation (25 Min) – SUID-Schwachstellen finden

**🐳 Docker:**

- Docker Grundlagen (10 Min)
- Docker Compose (15 Min)
- Container Forensics (20 Min)

**📦 Git:**

- Git Grundlagen (12 Min)
- Git Branching (10 Min)
- Git Time Machine CTF (15 Min)

### Was damals unter der Haube lief

Hier stand, das Terminal sei „echtes Linux“ und „kein Fake“. Das stimmte nicht. In dieser Fassung lief **WebContainer** von StackBlitz, also Node.js im Browser, und darauf eine selbst geschriebene Shell, die gut 25 Linux-Befehle nachgebaut hat. Wie das ging, steht im [Artikel zu WebContainer](/blog/webcontainer-linux-im-browser/).

Ein echtes Linux läuft erst in der heutigen Fassung: Alpine in einem Emulator.

## Für wen ist das gedacht?

### 🎓 FISI-Azubis & IT-Umschüler

Du lernst gerade für die IHK-Prüfung? Terminal Missionen hilft dir, die Praxis zu üben, die in der Theorie durchgenommen wird.

**Tipp:** Starte in der heutigen Fassung mit Episode 0, da lernst du die Bedienung.

### 🔄 Quereinsteiger

Du willst in die IT, aber das Terminal macht dir Angst? Verständlich. Terminal Missionen nimmt dir die Angst, indem du in einer sicheren Umgebung übst.

### 👥 Die Community

Ich baue das nicht, um Geld zu verdienen. Ich baue das, weil ich selbst so etwas gebraucht hätte.

Wenn dir Terminal Missionen hilft, erzähl anderen davon. Wenn du Feedback hast, [schreib mir](/kontakt/).

## Die Technik dahinter (für Nerds)

Der Stand vom Dezember 2025:

- **Frontend:** Astro 5 + React 19 + TypeScript
- **Terminal:** xterm.js für das Rendering
- **Shell:** Custom Node.js Shell mit 25+ Befehlen
- **Runtime:** WebContainer API (WebAssembly-basiert)
- **Design:** Tailwind CSS + Glassmorphism

Der Code ist öffentlich auf [GitHub](https://github.com/arn0ld87/alexle135.de).

## Was damals geplant war

Auf der Liste standen im Dezember 2025:

- **Mehr Missionen:** Kubernetes, Ansible, Netzwerk-Basics
- **Achievements:** Badges für abgeschlossene Tracks
- **Leaderboard:** Wer schafft die CTF-Challenges am schnellsten?
- **AI-Tutor:** KI-gestützte Hilfe bei Problemen (Button ist schon da!)

## Jetzt ausprobieren

Genug geredet. Öffne das Terminal und leg los:

[→ Linux-Krimi starten](/projekte/terminal-missionen/app/)

Bei Fragen oder Feedback: [Kontakt](/kontakt/) oder schreib mir auf LinkedIn.

---

**PS:** Wenn du andere FISI-Umschüler oder IT-Einsteiger kennst, teil diesen Artikel gerne. Je mehr Leute üben, desto besser! 🐧
