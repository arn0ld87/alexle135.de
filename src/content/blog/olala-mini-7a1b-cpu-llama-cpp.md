---
title: 'Olala mini 7A1B: OVHclouds Modell auf der CPU starten'
metaDescription: 'Olala mini 7A1B von OVHcloud lokal betreiben: llama.cpp-Fork bauen, GGUF laden, Server auf der CPU starten. Mit den Fallen bei Quantisierung, GPU und Speicher.'
summary: 'OVHcloud hat mit Olala mini 7A1B ein eigenes Sprachmodell unter Apache 2.0 veröffentlicht, das ohne Grafikkarte brauchbar schnell sein soll. Mit Ollama oder dem normalen llama.cpp lässt es sich nicht laden. Hier der Weg über den Fork des Herstellers.'
tags:
  - Local-LLM
  - KI
  - Self-Hosting
  - Linux
  - Tutorial
publishedAt: 2026-12-02
draft: false
faq:
  - question: Läuft Olala mini 7A1B mit Ollama oder LM Studio?
    answer: Nein, Stand Anfang Dezember 2026. Das Modell hat eine eigene Architektur, die das normale llama.cpp nicht kennt. Du brauchst den Fork von OVHcloud. Die Ollama-Befehle, die Hugging Face unter „Use this model" anzeigt, funktionieren nicht.
  - question: Welche Datei nehme ich für die CPU?
    answer: Eine quantisierte, zum Beispiel q6_k mit 6,3 GB oder q5_k_m mit 6,0 GB. Die bf16-Datei mit 13,6 GB ist für Grafikkarten und Macs mit Metal gedacht.
  - question: Spricht das Modell Deutsch?
    answer: OVHcloud nennt 37 Sprachen, überwiegend europäische. Deutsch wird in den Unterlagen, die ich gelesen habe, nicht ausdrücklich aufgeführt. In meinen Tests kamen die Antworten in sauberem Deutsch, die Überlegung davor läuft auf Englisch.
---

Ein europäischer Cloud-Anbieter bringt ein eigenes Sprachmodell heraus, und es soll auf einem gewöhnlichen Prozessor 50 Token pro Sekunde schaffen. Das war die Meldung von OVHcloud am 17. November. Zwei Tage später lagen die Gewichte von Olala mini 7A1B auf Hugging Face, unter Apache 2.0.

Wer danach `ollama run` tippt, bekommt eine Fehlermeldung. Das Modell hat eine Architektur, die bisher nur ein Fork von llama.cpp versteht. Auf Deutsch habe ich dazu nichts gefunden, die brauchbaren Berichte sind englisch und japanisch.

Die Schritte unten stammen aus der Model Card und aus dem Setup-Dokument im Fork. Durchgespielt habe ich sie mit dem Stand vom 1. Dezember (Commit `7c8d1e7`) auf einer Linux-VM mit 4 Kernen eines Xeon mit AVX-512 und 15 GB RAM, ohne Grafikkarte.

## Was an dem Modell anders ist

Der Name beschreibt den Aufbau: 7A1B steht für knapp 7 Milliarden Parameter, von denen pro Token etwa 1 Milliarde arbeitet. Das Modell hat 36 Schichten. 29 davon sind Mamba-3-Schichten, nur 7 nutzen klassische Attention. Dazu kommen 256 Experten pro Schicht, von denen jeweils 6 ausgewählt werden, plus einer, der immer mitrechnet.

Für die Praxis heißt das zweierlei. Es wird wenig gerechnet, deshalb reicht eine CPU. Und kein gängiges Werkzeug kennt diese Mischung, deshalb der Fork.

Der Kontext liegt bei 32.000 Token. 128.000 sind für Version 1.1 angekündigt.

## Was du brauchst

- Linux oder macOS mit Compiler, CMake und Git
- Rund 8 GB freien Arbeitsspeicher für den normalen Betrieb, dazu Platz für die Datei
- `curl` für den Download, gut 6 GB

## Schritt 1: Den Fork bauen

```bash
git clone https://github.com/OVHai-LLM/llama.cpp.git llama.cpp-olala
cd llama.cpp-olala
cmake -B build -DCMAKE_BUILD_TYPE=Release -DLLAMA_USE_PREBUILT_UI=OFF
cmake --build build -j
```

Das ist ein reiner CPU-Build. Die schnellen Rechenkerne für Olala gibt es laut Dokumentation für AVX-512, AVX2 und NEON.

Leg den Fork in ein eigenes Verzeichnis. Ein vorhandenes llama.cpp bleibt so unberührt, und du verwechselst später die Binärdateien nicht.

## Schritt 2: Die richtige Datei laden

| Datei      | Größe   | Gedacht für                |
| ---------- | ------- | -------------------------- |
| bf16       | 13,6 GB | Grafikkarte, Mac mit Metal |
| q8_0-safe2 | 6,9 GB  | CPU                        |
| q6_k       | 6,3 GB  | CPU                        |
| q5_k_m     | 6,0 GB  | CPU                        |

Eine 4-Bit-Variante bietet OVHcloud auf Hugging Face nicht an.

```bash
curl -L -O https://huggingface.co/OVHaiLLM/Olala-v1.0-mini-7A1B-GGUF/resolve/main/Olala-v1.0-mini-7A1B-q6_k.gguf
```

Die Model Card nennt stattdessen `hf download OVHaiLLM/Olala-v1.0-mini-7A1B-GGUF Olala-v1.0-mini-7A1B-q6_k.gguf --local-dir .` aus der Hugging-Face-CLI. Das Ergebnis ist dieselbe Datei.

Nimm die Dateien des Herstellers und quantisiere nicht selbst mit den üblichen Rezepten. Das Setup-Dokument warnt, dass dabei ohne zwei besondere Ausnahmen Dateien entstehen, die später stillschweigend NaN liefern.

## Schritt 3: Im Terminal testen

```bash
./build/bin/llama-cli -m Olala-v1.0-mini-7A1B-q6_k.gguf \
  -t 8 -fa 1 -nr \
  --temp 0.8 --top-p 0.9 --top-k 40 --reasoning-effort low
```

Die Schalter sind keine Kür:

- `-t` ist die Zahl der Threads. Setz sie auf die Zahl der physischen Kerne. Mehr macht es laut Dokumentation langsamer.
- `-fa 1` schaltet Flash Attention ein und gehört auf der CPU immer dazu.
- `-nr` schaltet das „Repacking" ab, das auf x86 bei diesem Modell bremst. Der Schalter ist nur für x86 gedacht.

## Schritt 4: Als Server starten

```bash
./build/bin/llama-server -m Olala-v1.0-mini-7A1B-q6_k.gguf \
  -t 8 -fa 1 -nr -ctk q8_0 -ctv q8_0 \
  -c 32768 -np 1 --port 8080
```

`-ctk` und `-ctv` halbieren den Speicher für den Kontext. `-np` ist die Zahl der parallelen Sitzungen. Der Kontext wird auf sie aufgeteilt, also rechne `-c` mal Sitzungen.

Das Beispiel in der Dokumentation des Forks enthält zusätzlich `--host 0.0.0.0`. Das habe ich weggelassen. Ohne die Angabe lauscht der Server nur auf `127.0.0.1`, und ein Modell-Server ohne Anmeldung hat im Netz nichts verloren.

Eine Eigenheit solltest du kennen: Prompts, die länger sind als `-c`, schlagen fehl. Andere Modelle schieben in dem Fall den Kontext weiter, ein Modell mit Mamba-Schichten kann das nicht.

## Überprüfung

Der Server spricht die OpenAI-Schnittstelle:

```bash
curl -s http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "messages": [{"role": "user", "content": "Erkläre in zwei Sätzen, was ein Reverse Proxy macht."}],
    "reasoning_effort": "low",
    "temperature": 0.6
  }' | python3 -m json.tool
```

Erwartet wird eine JSON-Antwort mit zwei Feldern in `message`: `reasoning_content` für die Überlegung und `content` für die Antwort. `reasoning_effort` kennt die Werte `none`, `low`, `medium` und `high`.

Wie schnell es bei dir ist, misst du so:

```bash
./build/bin/llama-bench -m Olala-v1.0-mini-7A1B-q6_k.gguf \
  -t 8 -fa 1 --repack 0 -p 512 -n 128
```

## Die Fallen

**Quantisierte Dateien auf der GPU.** Auf CUDA und Metal können die quantisierten Dateien NaN oder Zeichensalat liefern. Dort gehört die bf16-Datei hin, und die braucht mindestens 16 GB Grafik- oder gemeinsamen Speicher.

**Die „8 GB" aus der Ankündigung.** Sie gelten für die quantisierten Dateien auf der CPU. Die volle bf16-Datei hat 13,6 GB.

**Ältere Macs.** Die Model Card nennt für den M1 die Umgebungsvariable `OLALA_NO_FUSED_MOE=1`. Wer unter 16 GB hat oder mit Metal Probleme bekommt, rechnet mit `-ngl 0` auf der CPU und nimmt eine quantisierte Datei.

**Wenig Arbeitsspeicher.** Mit `--lazy-mode on` bleiben die Experten auf der SSD und werden pro Token nachgeladen. Für q5_k_m nennt die Dokumentation etwa 0,85 GiB für den Rest des Modells plus 0,3 GiB Puffer. Das geht nur mit SSD oder NVMe sinnvoll. Von einer Festplatte fällt die Geschwindigkeit laut Dokumentation auf etwa ein Token pro Sekunde.

**`unknown model architecture: 'olala'`.** Dann läuft eine Binärdatei aus dem normalen llama.cpp und nicht die aus dem Fork.

## Was bei mir herauskam

Der Build lief auf 4 Kernen ohne Fehler durch. `llama-bench` meldete danach:

```text
| model         |     size | params | backend | threads | test  |           t/s |
| olala ?B Q6_K | 5.87 GiB | 6.78 B | CPU     |       4 | pp512 | 146.97 ± 3.26 |
| olala ?B Q6_K | 5.87 GiB | 6.78 B | CPU     |       4 | tg128 |  17.44 ± 0.17 |
```

Das sind 147 Token pro Sekunde beim Einlesen und 17 beim Schreiben. Der Server-Prozess belegte mit 32.768 Token Kontext 6,9 GiB Arbeitsspeicher und lauschte wie erwartet nur auf `127.0.0.1`.

Die Testfrage nach dem Reverse Proxy beantwortete das Modell in zwei korrekten deutschen Sätzen. Dafür erzeugte es 279 Token, den größeren Teil davon als Überlegung in `reasoning_content`, und das trotz `reasoning_effort: low`. Bei 17 Token pro Sekunde wartest du also auf eine kurze Antwort rund 16 Sekunden.

Als Motor für einen Agenten wird es zäh. Ich habe den Server hinter [CowAgent](/blog/cowagent-selbst-hosten-rechte/) gehängt. Dessen erste Anfrage war 11.272 Token lang, bevor meine eigentliche Frage überhaupt dran war. Eine einfache Aufgabe mit einem Werkzeugaufruf dauerte auf den 4 Kernen knapp sieben Minuten. Der Werkzeugaufruf selbst klappte, die Antwort stimmte.

## Was die Zahlen wert sind

OVHcloud nennt 160 Token pro Sekunde auf einer RTX A4500 und 50 auf einem „Standardprozessor". Im Fork steht als Referenz ein EPYC 9334 mit 16 Threads und rund 109 Token pro Sekunde. Das ist ein Server-Prozessor und kein Laptop.

Eine unabhängige Messung stammt von einem japanischen Blogger: Mac mini M4 mit 16 GB, q6_k, 56 Token pro Sekunde. Das passt zur Größenordnung des Herstellers. Meine 17 Token pro Sekunde auf 4 virtuellen Kernen liegen deutlich darunter. Die 50 des Herstellers setzen also mehr voraus als irgendeinen Prozessor.

Zur Qualität gibt es weniger. Zum Start hat OVHcloud keine Benchmark-Ergebnisse veröffentlicht, das französische Fachportal ActuIA hat das angemerkt. In den englischen Berichten auf dev.to gilt es als schnell, aber schwächer beim Abrufen von Faktenwissen. Dazu kommt die Abhängigkeit vom Fork. Solange die Architektur nicht im Hauptzweig von llama.cpp liegt, hängst du an den Updates eines einzelnen Herstellers.

Ich würde Olala mini deshalb für Aufgaben testen, bei denen der Text schon vorliegt, also zusammenfassen oder Felder aus Dokumenten ziehen. Für Fragen aus dem Kopf des Modells gibt es bessere Kandidaten.

## Quellen

- [OVHcloud: Ankündigung von Olala mini](https://corporate.ovhcloud.com/en/newsroom/news/ovh-olala-mini/)
- [OVHaiLLM/Olala-v1.0-mini-7A1B auf Hugging Face](https://huggingface.co/OVHaiLLM/Olala-v1.0-mini-7A1B)
- [OVHaiLLM/Olala-v1.0-mini-7A1B-GGUF](https://huggingface.co/OVHaiLLM/Olala-v1.0-mini-7A1B-GGUF)
- [OVHai-LLM/llama.cpp](https://github.com/OVHai-LLM/llama.cpp), `docs/olala-setup.md` und `docs/olala.md`
- [ActuIA: OVHcloud unveils Olala mini, speeds but no scores](https://www.actuia.com/en/news/ovhcloud-unveils-olala-mini-its-first-llm-speeds-no-scores/)
- [Messung auf dem Mac mini M4 bei note.com](https://note.com/hacklog_stealth/n/nd3992065d7fb) (japanisch)
- [dev.to: Olala mini 7A1B is open, but only its fork can run it](https://dev.to/shamuddin/olala-mini-7a1b-is-open-but-only-its-fork-can-run-it-o95)
- [dev.to: Olala 7A1B says 8 GB, but the bf16 file is 13.59 GB](https://dev.to/ai_maya_063fc568e157562fd/olala-7a1b-says-8-gb-but-the-bf16-file-is-1359-gb-what-a-1b-active-hybrid-moe-needs-to-run-2mg)

**Weiterlesen:** [Hy4 flash und Qwen3.8: Was davon läuft zu Hause?](/blog/hy4-flash-qwen3-8-lokal-einordnung/)
