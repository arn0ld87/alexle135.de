---
title: 'CowAgent selbst hosten: erst die Rechte, dann der Start'
metaDescription: 'CowAgent (früher chatgpt-on-wechat) selbst hosten: Docker-Compose, lokales Modell über Ollama und die drei Einstellungen, die du vor dem ersten Start ändern solltest.'
summary: 'CowAgent ist in China einer der bekanntesten offenen KI-Agenten und kommt mit einer Web-Konsole, Gedächtnis und Anbindungen an Telegram, Slack und Discord. Ab Werk darf der Agent allerdings alles. Hier der Weg zu einer Installation, bei der das nicht so bleibt.'
tags:
  - KI-Agenten
  - Self-Hosting
  - Docker
  - Security
  - Ollama
publishedAt: 2026-11-28
draft: false
faq:
  - question: Ist CowAgent nur für WeChat gedacht?
    answer: Nein. Das Projekt hieß früher chatgpt-on-wechat, unterstützt aber inzwischen neben WeChat, Feishu, DingTalk und QQ auch Telegram, Slack, Discord und eine eigene Web-Konsole. Ohne konfigurierten Kanal läuft nur die Web-Konsole.
  - question: Kann CowAgent ein lokales Modell nutzen?
    answer: Ja. Jeder OpenAI-kompatible Endpunkt lässt sich als eigener Anbieter eintragen, für Ollama ist das http://localhost:11434/v1. Voreingestellt ist sonst deepseek-flash über die DeepSeek-API.
  - question: Was bedeutet der Modus full-access?
    answer: Der Agent darf Dateien überall lesen und schreiben und Shell-Befehle ohne Sandbox ausführen. Das ist die Voreinstellung. Die Alternativen heißen workspace-write und read-only.
---

CowAgent kennt in China fast jeder, der sich mit Chatbots beschäftigt hat. Das Projekt von zhayujie hieß lange chatgpt-on-wechat und war genau das: ein Bot für WeChat. Inzwischen ist daraus ein Agent geworden, mit Web-Konsole, Gedächtnis in drei Stufen, Skills und Zeitplänen. Anbinden lässt er sich auch an Telegram, Slack und Discord. Am 25. November kam Version 2.3.0 mit einer Mobil-App und Gerätekopplung. Der Code steht unter MIT-Lizenz.

Auf Deutsch habe ich dazu keine Anleitung gefunden. Die englische Dokumentation ist gut und führt auf dem kürzesten Weg zum laufenden Agenten. Mich interessiert hier eher, was der Agent nach dem Start darf.

Durchgespielt habe ich das mit Version 2.3.0 auf einer Linux-VM: den Container mit der geänderten Compose-Datei, dazu eine Installation ohne Docker, an der ein lokales Modell hing.

## Was du brauchst

- Docker mit Compose-Plugin
- Ein Modell: einen API-Schlüssel oder einen lokalen Server wie Ollama
- Einen Rechner, auf dem nichts liegt, was der Agent nicht sehen soll

Den dritten Punkt meine ich ernst. Das README sagt es selbst: Der Agent hat Zugriff auf das Betriebssystem, und du sollst ihn nur in einer Umgebung betreiben, der du vertraust.

## Schritt 1: Compose-Datei holen und lesen

Das README bewirbt einen Einzeiler, der ein Skript von einem CDN lädt und sofort ausführt. Den überspringe ich und nehme den Docker-Weg:

```bash
mkdir cowagent && cd cowagent
curl -O https://cdn.link-ai.tech/code/cow/docker-compose.yml
```

Vor dem Start lohnt ein Blick in die Datei. Diese Zeilen fallen auf:

```yaml
security_opt:
  - seccomp:unconfined
ports:
  - '9899:9899'
environment:
  WEB_HOST: '127.0.0.1'
  WEB_PASSWORD: ''
  AGENT_PERMISSION_MODE: 'full-access'
```

`seccomp:unconfined` schaltet den Syscall-Filter von Docker ab. Der Kommentar in der Datei begründet `full-access` damit, dass der Container schon die Grenze sei. Das stimmt nur so weit, wie der Container dicht ist, und ohne Seccomp-Profil ist er weniger dicht als üblich.

## Schritt 2: Drei Dinge ändern

**Port nur lokal veröffentlichen.** `"9899:9899"` bindet auf alle Schnittstellen des Hosts. Schreib stattdessen:

```yaml
ports:
  - '127.0.0.1:9899:9899'
```

**Passwort setzen.** Die Konsole lauscht im Container ab Werk auf `127.0.0.1`. Damit du sie vom Host aus erreichst, verlangt der Kommentar in der Compose-Datei `WEB_HOST: '0.0.0.0'` und ein `WEB_PASSWORD`. Trag beides ein. Das Passwort gehört in eine `.env`-Datei neben der Compose-Datei, nicht in die YAML-Datei, die du später vielleicht in ein Repo legst:

```yaml
environment:
  WEB_HOST: '0.0.0.0'
  WEB_PASSWORD: '${COW_WEB_PASSWORD}'
```

**Rechte senken.** CowAgent kennt drei Stufen:

| Modus             | Was der Agent darf                  |
| ----------------- | ----------------------------------- |
| `read-only`       | lesen, nichts verändern             |
| `workspace-write` | nur im Arbeitsverzeichnis schreiben |
| `full-access`     | alles, ohne Sandbox                 |

Voreingestellt ist `full-access`, in der Compose-Datei wie in der normalen Konfiguration. Ich würde mit `workspace-write` anfangen:

```yaml
environment:
  AGENT_PERMISSION_MODE: 'workspace-write'
```

Das ist nur der Vorgabewert für neue Sitzungen. Laut Dokumentation lässt sich der Modus pro Sitzung einzeln anheben, wenn eine Aufgabe es braucht.

## Schritt 3: Starten

```bash
docker compose up -d
docker compose logs -f
```

Danach ist die Konsole unter `http://localhost:9899` erreichbar. Liegt der Container auf einem Server, kommst du mit einem SSH-Tunnel heran:

```bash
ssh -L 9899:127.0.0.1:9899 benutzer@server
```

## Schritt 4: Lokales Modell eintragen

Ohne Angabe nimmt CowAgent `deepseek-flash` und erwartet einen DeepSeek-Schlüssel. Ein eigener Endpunkt lässt sich in der Web-Konsole anlegen oder über eine `config.json` im Volume `./cow-data`. Die Datei existiert nach dem ersten Start noch nicht, du legst sie selbst an und startest den Container neu:

```json
{
  "model": "NAME-AUS-OLLAMA-LIST",
  "bot_type": "custom:ollama01",
  "custom_providers": [
    {
      "id": "ollama01",
      "name": "Ollama",
      "api_base": "http://localhost:11434/v1",
      "model": "NAME-AUS-OLLAMA-LIST"
    }
  ]
}
```

`id` ist eine frei wählbare, eindeutige Zeichenfolge, `bot_type` verweist mit `custom:<id>` darauf. Bei `model` trägst du den Namen ein, den `ollama list` bei dir ausgibt, und zwar an beiden Stellen. Bei mir blieb sonst `deepseek-flash` als Standard stehen, obwohl der Anbieter in der Auswahl auftauchte. Den API-Schlüssel darfst du weglassen.

Eine Falle steckt in der Adresse. `localhost` meint im Container den Container selbst. Läuft Ollama auf dem Host, trägst du dessen Adresse ein, unter Docker Desktop zum Beispiel `http://host.docker.internal:11434/v1`.

Rechne außerdem mit dem Verbrauch. Das README warnt, dass der Agenten-Modus deutlich mehr Token braucht als ein normaler Chat. Ich habe nachgemessen. Die Frage „Welche Dateien liegen in deinem Arbeitsverzeichnis?“ ging als Anfrage mit 11.272 Token an das Modell, weil Systemprompt und Werkzeug-Definitionen jedes Mal mitreisen. Mit dem Werkzeugaufruf und der Antwort waren es am Ende 12.845 Token Eingabe und zwei Runden.

Als Modell hing bei mir Olala mini 7A1B über `llama-server` daran, auf 4 CPU-Kernen ohne Grafikkarte. Die Antwort war richtig und brauchte knapp sieben Minuten. Für einen Agenten dieser Größe willst du also eine Grafikkarte oder eine API.

![CowAgent-Konsole mit der Antwort des lokalen Modells: Liste der Dateien im Arbeitsverzeichnis nach einem bash-Aufruf](../../assets/blog/cowagent-konsole-olala-antwort.webp)

## Die Sandbox ohne Container

Wer CowAgent direkt auf dem Rechner installiert, bekommt eine zusätzliche Schutzschicht, die ab Werk aus ist. In der `config.json`:

```json
{
  "agent_permission_mode": "workspace-write",
  "agent_security": {
    "mark_external_content": true,
    "sandbox": true,
    "sandbox_network": true
  }
}
```

Diesen Teil habe ich aus der Dokumentation übernommen und nicht ausprobiert. `sandbox` sperrt Shell-Befehle in den Modi `read-only` und `workspace-write` in eine Betriebssystem-Sandbox, auf macOS mit Seatbelt, unter Linux mit bubblewrap. Das Paket `bwrap` musst du selbst installieren. Sitzungen im Modus `full-access` laufen nie in der Sandbox.

`mark_external_content` kennzeichnet alles, was aus dem Netz oder von MCP-Werkzeugen kommt, als Daten. Das soll verhindern, dass der Agent Anweisungen folgt, die jemand in einer Webseite versteckt hat. Die Dokumentation schreibt dazu ehrlich, dass es das Risiko senkt und nicht beseitigt.

Eine Sache ist mir bei der Installation ohne Docker aufgefallen. Steht `web_host` leer und ist ein Passwort gesetzt, lauscht die Konsole von selbst auf `0.0.0.0`. Ohne Passwort bleibt sie auf `127.0.0.1`. Wer ein Passwort setzt und trotzdem nur über einen Tunnel hineinwill, trägt `"web_host": "127.0.0.1"` ausdrücklich ein. Danach stand bei mir im Log „Listening on 127.0.0.1 only“.

Zwei Grenzen nennt die Dokumentation ebenfalls. Die Sandbox gilt nur für Shell-Befehle, das eingebaute Python-Werkzeug läuft im Prozess des Agenten. Und in einem Container ohne User-Namespaces startet die Sandbox gar nicht. Die Befehle laufen dann wie vorher, der Grund steht im Log.

## Überprüfung

```bash
docker compose ps
docker compose logs | grep "override config"
```

Erwartet wird in der Spalte für die Ports `127.0.0.1:9899->9899/tcp` und im Log diese zwei Zeilen:

```text
[INIT] override config by environ args: agent_permission_mode=workspace-write
[INIT] override config by environ args: web_password=********
```

Im Browser fragt die Konsole dann zuerst nach dem Passwort. Im Eingabefeld sitzt unten ein Schild-Symbol. Dahinter steht der Modus der Sitzung, und dort sollte „Workspace write“ angehakt sein.

![Auswahl der Rechte pro Sitzung in der CowAgent-Konsole: Full access, Workspace write und Read-only](../../assets/blog/cowagent-rechte-pro-sitzung.webp)

## Für wen sich das lohnt

CowAgent bringt viel mit, was man sich bei anderen Projekten zusammenstecken muss: Konsole, Kanäle, Gedächtnis, Zeitpläne. Wer einen Assistenten für Telegram oder Slack sucht und den Aufbau nicht selbst programmieren will, ist hier schnell am Ziel.

Der Preis ist die Voreinstellung. Ein Agent mit vollem Zugriff, offenem Port und leerem Passwort ist für einen Testrechner gedacht. Auf einem Server, auf dem noch andere Dienste laufen, würde ich ihn so nicht starten.

## Quellen

- [zhayujie/CowAgent auf GitHub](https://github.com/zhayujie/CowAgent), README und `docs/`
- [CowAgent-Dokumentation](https://docs.cowagent.ai/), Abschnitte Architektur und eigene Modellanbieter
- [Release-Notizen zu v2.3.0](https://docs.cowagent.ai/releases/v2.3.0)
- [docker-compose.yml des Projekts](https://cdn.link-ai.tech/code/cow/docker-compose.yml)

**Weiterlesen:** [nanobot selbst hosten: ein Agent, ein Python-Prozess](/blog/nanobot-selbst-hosten-lokales-modell/)
