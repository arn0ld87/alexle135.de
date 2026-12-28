---
title: 'CTF für Einsteiger – Was sind Capture The Flag Challenges?'
metaDescription: 'Was ist Capture The Flag? Ein Einstieg in CTF-Challenges für Anfänger: drei typische Aufgaben, die passenden Linux-Befehle und Plattformen zum Üben.'
summary: 'Du hast von CTF gehört, aber keine Ahnung was das ist? Ich erkläre dir, was Capture The Flag Challenges sind, wie drei typische Aufgaben aussehen und wo du üben kannst.'
publishedAt: 2025-12-04
updatedAt: 2026-12-28
tags:
  - CTF
  - Linux
  - Security
  - Tutorial
  - Anfänger
heroImage: ../../assets/blog/motiv-terminal.webp
heroImageAlt: 'Ausgeschaltetes altes Röhrenterminal mit Tastatur auf einer dunklen Werkbank.'
author: Alexander Schneider
---

## Was zum Teufel ist CTF?

CTF steht für **Capture The Flag** – und nein, es geht nicht um Paintball.

In der IT-Security ist CTF ein spielerischer Wettbewerb, bei dem du versteckte "Flags" (meistens Textstrings) finden musst. Diese Flags sind in Systemen, Dateien oder Code versteckt – und du musst sie mit deinen Skills aufspüren.

**Typischer CTF-Flow:**

1. Du bekommst eine Aufgabe, zum Beispiel "Finde das versteckte Passwort"
2. Du analysierst das System mit verschiedenen Tools
3. Du findest die Flag, zum Beispiel `FLAG{SuperSecret123}`
4. Du gibst die Flag ein und bekommst Punkte

## Warum sind CTFs so beliebt?

CTFs sind der Grund, warum viele Security-Experten so gut sind. Du lernst:

- **Praktisches Denken:** Echte Probleme lösen statt Theorie pauken
- **Tool-Kenntnisse:** `grep`, `base64`, `strings`, `find` und alles was du brauchst
- **Kreatives Denken:** Manchmal ist die Lösung nicht offensichtlich
- **Frustrationstoleranz:** Wenn du 2 Stunden an einem Flag hängst, härtet das ab

Und das Beste: **Es macht Spaß.** Das Gefühl, wenn du nach langer Suche endlich die Flag findest, ist unbezahlbar.

## Drei typische Aufgaben

Die drei Aufgaben gab es früher als Missionen in meinem Browser-Terminal. In der heutigen Fassung sind sie nicht mehr drin. Als Beispiele taugen sie trotzdem, weil dir solche Muster in Einsteiger-CTFs ständig begegnen.

### 🔍 Versteckte Dateien

**Die Story:** Ein Admin hat ein Passwort versteckt. Finde es!

**Was du lernst:**

- Versteckte Dateien finden wie `.secret` oder `.hidden`
- Mit `grep` nach Patterns suchen
- Base64 Encoding entschlüsseln

**Beispiel-Ablauf:**

```bash
# Versteckte Dateien anzeigen
ls -la

# Nach "secret" in allen Dateien suchen
grep -r "secret" .

# Base64 entschlüsseln
echo "U3VwZXJTZWNyZXQxMjM=" | base64 -d
```

**Schwierigkeit:** ⭐⭐ Mittel (perfekt zum Einstieg)

### 🔎 Logs auswerten

**Die Story:** Ein Server wurde gehackt. Analysiere die Logs und finde den Angreifer!

**Was du lernst:**

- Log-Dateien analysieren in `/var/log/`
- Mit `awk` und `sort` Daten extrahieren
- Muster erkennen und Anomalien finden

**Typische Befehle:**

```bash
# Die letzten 50 Zeilen eines Logs
tail -n 50 /var/log/auth.log

# Nach "Failed" suchen
grep "Failed" /var/log/auth.log

# Einzigartige IPs extrahieren
awk '{print $1}' access.log | sort | uniq -c | sort -rn
```

**Schwierigkeit:** ⭐⭐⭐ Fortgeschritten

### 🔐 Rechte ausweiten

**Die Story:** Du bist User "bob" ohne sudo. Erlange Root-Rechte!

**Was du lernst:**

- SUID Binaries finden
- Berechtigungen verstehen
- Schwachstellen ausnutzen

**Beispiel:**

```bash
# SUID-Binaries finden
find / -perm -4000 2>/dev/null

# Berechtigungen checken
ls -la /usr/bin/suspicious_binary
```

**Schwierigkeit:** ⭐⭐⭐⭐ Expert

## CTF-Tipps für Anfänger

### 1. Lies die Aufgabe genau

Oft stecken Hinweise in der Aufgabenstellung. "Ein Admin hat etwas **versteckt**" sollte dich an versteckte Dateien wie `.datei` erinnern.

### 2. Fang mit dem Offensichtlichen an

```bash
# Diese Befehle immer zuerst:
ls -la          # Was ist hier?
cat README.md   # Gibt's ne Readme?
find . -type f  # Alle Dateien listen
```

### 3. Google ist dein Freund

Wenn du nicht weiterkommst, google den Fehler oder das Tool. `base64 decode linux command` bringt dich weiter.

### 4. Mach Notizen

Schreib auf, was du schon probiert hast. Bei komplexen CTFs verliert man sonst den Überblick.

### 5. Gib nicht auf

Die besten CTF-Player sind nicht die Klügsten, sondern die Hartnäckigsten. Manchmal dauert es Stunden.

## Wo kann ich CTFs üben?

### Für Anfänger:

- **[OverTheWire Bandit](https://overthewire.org/wargames/bandit/):** Der Klassiker für SSH-Einsteiger
- **[PicoCTF](https://picoctf.org/):** CTFs speziell für Schüler und Studenten

Kein CTF, aber verwandt: In meinem [Linux-Krimi](/projekte/terminal-missionen/) untersuchst du einen Server, auf dem nachts Dateien verschwinden. Du prüfst Logins, liest eine Git-Historie und findest einen Cronjob, alles in einem echten Alpine Linux im Browser.

### Für Fortgeschrittene:

- **[HackTheBox](https://www.hackthebox.com/):** Realistische Maschinen hacken
- **[TryHackMe](https://tryhackme.com/):** Geführte Lernpfade
- **[VulnHub](https://www.vulnhub.com/):** VMs zum Downloaden und Hacken

## Jetzt loslegen

Genug Theorie. Fang mit [OverTheWire Bandit](https://overthewire.org/wargames/bandit/) an. In den ersten Leveln liest du Dateien mit komischen Namen und suchst versteckte, also genau das aus der ersten Aufgabe oben.

---

**Nächster Schritt:** Wenn dir CTFs gefallen, lies meinen Artikel über [Linux-Befehle für Einsteiger](/blog/linux-befehle-fuer-einsteiger/) – die Grundlage für alle CTF-Challenges.
