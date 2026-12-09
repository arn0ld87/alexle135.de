---
title: 'nanobot selbst hosten: ein Agent, ein Python-Prozess'
metaDescription: 'nanobot von der Universität Hongkong selbst hosten: Installation mit uv, lokales Modell über Ollama anbinden, Web-Oberfläche per SSH-Tunnel und Betrieb als systemd-Dienst.'
summary: 'nanobot ist ein persönlicher KI-Agent aus Hongkong, der als einzelner Python-Prozess läuft. Hier der Weg von der Installation über ein lokales Modell bis zum systemd-Dienst, mit den Stellen, an denen die Anleitung im README zu kurz greift.'
tags:
  - KI-Agenten
  - Self-Hosting
  - Ollama
  - Local-LLM
  - Python
  - systemd
heroImage: '../../assets/blog/nanobot-weboberflaeche-lokales-modell.webp'
heroImageAlt: 'Web-Oberfläche von nanobot mit einer deutschen Antwort des lokalen Modells auf die Frage nach TCP und UDP'
publishedAt: 2026-11-23
draft: false
faq:
  - question: Brauche ich für nanobot einen API-Schlüssel?
    answer: Nicht zwingend. nanobot spricht jeden OpenAI-kompatiblen Endpunkt an, also auch Ollama, vLLM oder LM Studio auf dem eigenen Rechner. Für Ollama reicht die Adresse des Servers, ein Schlüssel wird meist nicht verlangt.
  - question: Wie viel Arbeitsspeicher braucht nanobot?
    answer: Der Agent selbst ist klein. Die mitgelieferte Docker-Compose-Datei begrenzt den Container auf 1 GB RAM und eine CPU, reserviert sind 256 MB. Den Speicher frisst das Modell, nicht nanobot.
  - question: Kann ich die Web-Oberfläche ins Internet stellen?
    answer: Lass es. Die Oberfläche lauscht ab Werk nur auf 127.0.0.1. Für den Zugriff von unterwegs nimmst du einen SSH-Tunnel oder ein privates Netz wie Tailscale. Wer Port 8765 trotzdem öffnet, braucht mindestens ein Passwort und eine Firewall-Regel.
---

Viele Agenten-Projekte bringen eine Desktop-App mit, eine Datenbank und mehrere Hintergrunddienste. nanobot geht den anderen Weg. Das Projekt kommt von HKUDS, einer Forschungsgruppe der Universität Hongkong, steht unter MIT-Lizenz und besteht im Betrieb aus einem einzigen Python-Prozess, dem Gateway. Web-Oberfläche und Terminal-Oberfläche hängen beide daran.

Die guten Anleitungen dazu sind chinesisch oder englisch. Auf Deutsch habe ich nur maschinell übersetzte Kurzseiten gefunden. Hier ist der Weg, den ich mit Version 0.4.2 durchgespielt habe.

## Was du brauchst

- Python 3.11 oder neuer
- [uv](https://docs.astral.sh/uv/) für die Installation. `pip` in einer virtuellen Umgebung geht genauso.
- Ein Modell. Entweder ein API-Schlüssel oder ein lokaler Server wie Ollama, der schon läuft.

## Schritt 1: Installieren

Das README bewirbt einen Einzeiler mit `curl | sh`. Ich installiere lieber über das Paket, dann weiß ich, was passiert:

```bash
uv tool install nanobot-ai
nanobot --version
```

Erwartete Ausgabe:

```text
🐈 nanobot v0.5.0
```

Geschrieben habe ich diese Anleitung mit Version 0.4.2. Am 9. Dezember habe ich alle Schritte mit 0.5.0 wiederholt, die Befehle sind gleich geblieben.

## Schritt 2: Konfiguration anlegen

```bash
nanobot onboard
```

Das erzeugt `~/.nanobot/config.json` und einen Arbeitsordner unter `~/.nanobot/workspace` mit ein paar Markdown-Dateien: `SOUL.md`, `AGENTS.md`, `USER.md` und `memory/MEMORY.md`. Darin steht später, wie der Agent sich verhält und was er sich gemerkt hat. Alles Klartext, alles mit einem Editor änderbar.

## Schritt 3: Ein lokales Modell eintragen

Ab Werk steht in der Konfiguration ein Claude-Modell über einen Cloud-Anbieter. Für ein lokales Modell brauchst du zwei Einträge: den Anbieter mit seiner Adresse und ein Preset, das auf ihn zeigt.

In `~/.nanobot/config.json` sind die Blöcke schon vorhanden, du füllst sie nur:

```json
{
  "providers": {
    "ollama": {
      "apiBase": "http://localhost:11434/v1"
    }
  },
  "modelPresets": {
    "primary": {
      "provider": "ollama",
      "model": "qwen3.6:27b",
      "maxTokens": 4096,
      "contextWindowTokens": 32768
    }
  },
  "agents": {
    "defaults": {
      "modelPreset": "primary"
    }
  }
}
```

Die Datei hat rund 20 KB und viele weitere Schlüssel. Ändere nur diese drei Stellen. Wer die ganze Datei durch den Ausschnitt ersetzt, verliert alle übrigen Schlüssel.

Der Modellname muss exakt dem entsprechen, was `ollama list` anzeigt. `contextWindowTokens` sollte zu dem passen, was dein Ollama tatsächlich als Kontext bereitstellt. Trägst du hier mehr ein, schneidet Ollama still ab, und der Agent verliert mitten in der Aufgabe den Anfang des Gesprächs.

Dasselbe geht in der Oberfläche unter Settings, Models. Ich finde die Datei schneller.

## Schritt 4: Prüfen

```bash
nanobot status
```

Die Zeilen, auf die es ankommt:

```text
Config: /home/alex/.nanobot/config.json ✓
Workspace: /home/alex/.nanobot/workspace ✓
Model: qwen3.6:27b (preset: primary)
Agent: ✓ provider/model configuration is ready
```

Dann eine einzelne Nachricht ohne Oberfläche:

```bash
nanobot agent -m "Sag Hallo."
```

Kommt eine Antwort, steht die Verbindung zum Modell. Bei mir hing ein kleines Modell über `llama-server` an der Adresse, auf 4 CPU-Kernen ohne Grafikkarte. Die Antwort auf eine Ein-Satz-Frage kam nach gut anderthalb Minuten, denn nanobot schickte dafür 6.878 Token an das Modell. Kommt keine, liegt es fast immer am Modellnamen oder daran, dass Ollama nicht läuft.

Ein Detail, das im README fehlt: nanobot schickt bei jeder Anfrage Werkzeug-Definitionen mit. Ein Modell ohne Tool-Calling antwortet zwar auf „Sag Hallo“, scheitert aber, sobald der Agent eine Datei lesen soll. Nimm ein Modell, das Tool-Calling kann.

## Schritt 5: Die Web-Oberfläche

```bash
nanobot webui --no-open --yes
```

`--no-open` verhindert, dass ein Browser aufgeht. Das brauchst du auf einem Server ohne Bildschirm. `--yes` bestätigt die Einrichtung der Oberfläche. Ohne den Schalter bricht der Befehl in einer Shell ohne Eingabe ab:

```text
Error: WebUI setup needs confirmation. Re-run with --yes or use `nanobot onboard --wizard`.
```

Danach gibt nanobot einen Anmeldelink aus, der mit `http://127.0.0.1:8765/#/?bootstrapSecret=` beginnt. Der Link meldet dich an. Behandle ihn wie ein Passwort.

Läuft nanobot auf einem Server, holst du die Oberfläche per SSH-Tunnel auf deinen Rechner:

```bash
ssh -N -L 127.0.0.1:8765:127.0.0.1:8765 user@SERVER
```

Dann öffnest du den kompletten Link lokal im Browser. Der Port bleibt auf dem Server geschlossen.

Unten links im Eingabefeld steht „Full Access“. Das ist die Voreinstellung, und sie erlaubt dem Agenten Dateizugriffe und Befehle außerhalb des Arbeitsordners. Schau dir die Auswahl an, bevor du ihm eine Aufgabe gibst, bei der er selbst Befehle ausführt.

Ob das Gateway lebt, sagt der Health-Endpunkt:

```bash
curl --fail http://127.0.0.1:18790/health
```

```json
{ "status": "ok", "process": "alive", "ready": true, "websocket": "running" }
```

Die echte Antwort enthält zusätzlich Laufzeit-IDs und die Version.

## Schritt 6: Als Dienst laufen lassen

Ein Agent, der Aufgaben nach Zeitplan erledigen soll, darf nicht an einem offenen Terminal hängen. nanobot bringt dafür einen eigenen Befehl mit:

```bash
nanobot gateway install-service --manager systemd --dry-run   # zeigt, was passieren würde
nanobot gateway install-service --manager systemd             # installiert und startet
```

Das legt einen systemd-Dienst für deinen Benutzer an, nicht für root. Die üblichen Befehle:

```bash
systemctl --user status nanobot-gateway
journalctl --user -u nanobot-gateway -f
```

Benutzerdienste enden, wenn du dich abmeldest. Auf einem Server willst du das nicht:

```bash
loginctl enable-linger $USER
```

Getestet habe ich das in einem Debian 13 mit systemd. Der Befehl schreibt die Unit nach `~/.config/systemd/user/nanobot-gateway.service`, aktiviert sie und startet sie. `ExecStart` zeigt auf das Python der uv-Installation, `NoNewPrivileges=yes` ist gesetzt. Acht Sekunden später meldete `systemctl --user status` den Dienst als `active (running)` mit 114 MB Speicher, und der Health-Endpunkt antwortete.

Mit aktiviertem Linger habe ich die Maschine neu gestartet. Der Dienst lief danach wieder, ohne dass ein Benutzer angemeldet war.

## Der Docker-Weg

Wer Container bevorzugt, findet im Repo eine `docker-compose.yml`. Ich habe das Image daraus gebaut und den Dienst `nanobot-gateway` gestartet. Das Image ist 1,41 GB groß, der Container belegte im Leerlauf 103 MB.

Auffällig ist, dass die Datei ordentlich gehärtet ist: `cap_drop: ALL`, dazu nur die drei Capabilities, die der Einstiegspunkt zum Wechsel auf den unprivilegierten Benutzer braucht, und `no-new-privileges`. Im laufenden Container gehört der Prozess `nanobot-gateway` dem Benutzer 1000 und nicht root. Das sieht man in Projekten dieser Art selten.

Zwei Dinge würde ich trotzdem ändern. Die Datei veröffentlicht Port 8765 auf allen Schnittstellen. Schreib `127.0.0.1:8765:8765` hin, wenn du über einen Tunnel oder einen Reverse Proxy gehst. Und setz vor dem ersten Start ein eigenes Passwort über `NANOBOT_WEB_TOKEN`. Ohne die Variable würfelt der Einstiegspunkt eins aus und schreibt es einmal ins Log:

```bash
docker logs nanobot-gateway 2>&1 | grep 'password:'
```

Ollama auf dem Host erreichst du aus dem Container nicht über `localhost`, dort kam bei mir keine Verbindung zustande. Mit Docker Desktop trägst du `http://host.docker.internal:11434/v1` als `apiBase` ein. Unter Linux gibt es den Namen nur, wenn du ihn im Compose-Dienst mit `extra_hosts: ["host.docker.internal:host-gateway"]` anlegst.

## Wofür ich es nehmen würde

nanobot ist ein persönlicher Assistent, kein Coding-Agent. Seine Stärke sind die Anbindungen. Das README nennt über 15 Chat-Apps, darunter Telegram, Slack, Discord und E-Mail. Dazu kommen Aufgaben nach Zeitplan und ein Gedächtnis in Markdown-Dateien.

Was mir gefällt: Ich kann jede Datei lesen, die das Verhalten bestimmt. Was mich vorsichtig macht: Ein Agent mit Shell-Zugriff und Chat-Anbindung ist ein Fernzugang zu deinem Rechner. Die Dokumentation sagt selbst, dass du `allowFrom` oder Pairing einrichten sollst, bevor irgendetwas außerhalb von localhost erreichbar ist. Mach das zuerst und nicht irgendwann.

## Quellen

- [HKUDS/nanobot auf GitHub](https://github.com/HKUDS/nanobot), README und `docs/`
- [nanobot: Deployment](https://github.com/HKUDS/nanobot/blob/main/docs/deployment.md)
- [nanobot: Providers & Models](https://github.com/HKUDS/nanobot/blob/main/docs/providers.md)
- [nanobot-ai auf PyPI](https://pypi.org/project/nanobot-ai/), Version 0.4.2 vom 21. November 2026, Nachtest mit 0.5.0 vom 7. Dezember 2026

**Weiterlesen:** [Ollama + Open WebUI: Dein eigener ChatGPT in 10 Minuten](/blog/ollama-openwebui-docker-tutorial/)
