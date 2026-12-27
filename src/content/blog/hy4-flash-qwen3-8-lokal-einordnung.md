---
title: 'Hy4 flash und Qwen3.8: Was davon läuft zu Hause?'
metaDescription: 'Tencent Hy4 flash und Alibaba Qwen3.8-27B im Vergleich: Dateigrößen, Speicherbedarf, Lizenzen und was die Zahlen der Hersteller wert sind.'
summary: 'Tencent hat die Gewichte von Hy4 flash freigegeben, Alibaba liefert mit Qwen3.8-27B seit August ein Modell für eine einzelne Grafikkarte. Ich habe die Model Cards nebeneinandergelegt und nachgerechnet, was davon auf privater Hardware ankommt.'
tags:
  - Local-LLM
  - KI
  - Self-Hosting
  - Neuigkeiten
  - Homelab
publishedAt: 2026-11-26
draft: false
faq:
  - question: Läuft Hy4 flash auf einer normalen Grafikkarte?
    answer: Nein. Die kleinste offizielle GGUF-Datei ist 135 GB groß, die übliche Q4_K_M-Variante 168,4 GB. Tencent empfiehlt in der Model Card selbst vLLM oder SGLang mit acht GPUs.
  - question: Wie viel Speicher braucht Qwen3.8-27B?
    answer: Die Q4-Quantisierungen von Unsloth liegen zwischen 16,6 und 17,7 GB. Mit Kontext solltest du rund 24 GB VRAM oder gemeinsamen Speicher einplanen.
  - question: Darf ich beide Modelle kommerziell nutzen?
    answer: Qwen3.8-27B steht unter Apache 2.0. Hy4 flash hat eine eigene Tencent-Lizenz, die von Apache abgeleitet ist und für große Anbieter von Modell-Diensten eine gesonderte Vereinbarung verlangt. Lies den Text, bevor du ein Produkt darauf baust.
---

Am 17. November hat Tencent die Gewichte von Hy4 flash veröffentlicht. 220 Milliarden Parameter, eine Million Token Kontext, Gewichte zum Herunterladen: Das klingt nach einem Modell der Oberklasse für alle. Offen sind die Gewichte tatsächlich. Ob du sie starten kannst, ist eine andere Frage, und die beantwortet ein Blick auf die Dateigrößen.

Ich habe mir dafür die Model Cards von Hy4 flash und von Qwen3.8-27B angesehen, dem Modell, das Alibaba im August herausgebracht hat. Selbst gestartet habe ich hier keins von beiden. Alle Zahlen stammen von den Herstellern oder von den Leuten, die die Quantisierungen gebaut haben, und so sind sie auch gekennzeichnet.

## Die Eckdaten

| Merkmal                 | Hy4 flash                                     | Qwen3.8-27B           |
| ----------------------- | --------------------------------------------- | --------------------- |
| Hersteller              | Tencent                                       | Alibaba               |
| Gewichte verfügbar seit | 17. November 2026                             | 14. August 2026       |
| Parameter               | 220 Mrd., davon rund 12 Mrd. aktiv            | 27,8 Mrd., alle aktiv |
| Aufbau                  | Mixture of Experts, 512 Experten, 16 je Token | dicht                 |
| Kontext                 | 1 Mio. Token                                  | 262.144 Token         |
| Lizenz                  | Tencent Hy License 1.0                        | Apache 2.0            |
| Übliche Q4-Datei        | 168,4 GB                                      | 16,6 GB               |

Die zwei Modelle spielen in verschiedenen Klassen. Dass ich sie trotzdem nebeneinanderstelle, liegt an der Frage, die mich bei jeder Veröffentlichung interessiert: Was davon kann ich auf eigener Hardware betreiben?

## Hy4 flash: schnell rechnen, viel laden

Hy4 flash ist ein Mixture-of-Experts-Modell. Von 220 Milliarden Parametern arbeiten pro Token nur etwa 12 Milliarden. Deshalb ist es beim Rechnen so flott wie ein kleines Modell.

Im Speicher liegen müssen trotzdem alle 220 Milliarden. Welche Experten das nächste Token braucht, entscheidet sich erst beim Rechnen. Die Rechenlast ist also klein und der Speicherbedarf riesig.

Die offiziellen GGUF-Dateien zeigen das deutlich:

| Quantisierung | Größe    |
| ------------- | -------- |
| Q4_K_M        | 168,4 GB |
| Q3_K          | 155,4 GB |
| IQ2           | 135 GB   |

Dazu kommt eine Community-Variante in IQ2_XXS mit 84,7 GB. Ihre Ersteller nennen sie selbst experimentell und geben an, dass das wahrscheinlichste Token nur in 76,4 Prozent der Fälle mit dem des Originals übereinstimmt. Jedes vierte Mal weicht das Modell also schon beim ersten Kandidaten ab. Für ein Experiment ist das in Ordnung. Für Arbeit, bei der es auf das Ergebnis ankommt, würde ich es nicht nehmen.

Dann die Software. llama.cpp kann Hy4 flash bisher nur mit einem Pull Request, der noch nicht gemergt ist (#32517). Ollama und LM Studio bauen auf llama.cpp auf und dürften damit vorerst ebenfalls ausfallen. Tencent empfiehlt in der Model Card vLLM oder SGLang mit acht GPUs.

Auch die Geschwindigkeit verdient einen zweiten Blick. Tencent wirbt mit 150 Token pro Sekunde, gemessen auf Server-Hardware. Die Herausgeber der Quantisierungen nennen für ein MacBook Pro mit M5 Max und 128 GB 48 Token pro Sekunde, für vier A100-Karten 23 bis 26. Brauchbar ist das, aber ein Rechner mit 128 GB gemeinsamem Speicher steht bei den wenigsten unter dem Schreibtisch.

Bleibt die Lizenz. Die Tencent Hy License 1.0 ist von Apache abgeleitet, enthält aber eine Schwelle: Wer das Modell als Dienst anbietet und über 50 Millionen US-Dollar Jahresumsatz oder 100 Millionen monatlich aktive Nutzer kommt, braucht eine eigene Vereinbarung. Für ein Homelab ist das egal. Für eine Firma heißt es, dass jemand den Text lesen muss, bevor das Modell in ein Produkt wandert.

## Qwen3.8-27B: das Modell für eine Karte

Qwen3.8-27B ist das Gegenteil. Es ist dicht gebaut, hat 27,8 Milliarden Parameter, steht unter Apache 2.0 und nimmt auch Bilder entgegen. Unsloth bietet diese Quantisierungen an:

| Quantisierung | Größe   |
| ------------- | ------- |
| UD-Q4_K_M     | 16,6 GB |
| UD-Q4_K_XL    | 17,7 GB |
| UD-Q5_K_M     | 19,9 GB |
| UD-Q6_K       | 22 GB   |
| Q8_0          | 29 GB   |
| BF16          | 54,7 GB |

Mit einer Q4-Datei und etwas Kontext landest du bei rund 24 GB. Das passt auf eine Grafikkarte mit 24 GB oder auf einen Mac mit 32 GB gemeinsamem Speicher. Das Kontextfenster von 262.144 Token lässt sich dort allerdings nicht ausfahren, denn der Kontext kostet zusätzlichen Speicher. Wer mit 16 GB arbeitet, muss kleiner quantisieren oder einen Teil auf die CPU auslagern, und beides kostet Qualität oder Tempo.

Alibaba nennt für das Modell 61,7 Prozent auf SWE-bench Pro und stellt daneben 53,4 Prozent für Claude Opus 4.6. Das ist eine Angabe des Herstellers, gemessen in dessen eigenem Aufbau. Solche Vergleiche hängen stark davon ab, welches Werkzeug um das Modell herum läuft und wie viele Versuche es bekommt. Ich lese die Zahl als Hinweis, dass das Modell für Code taugt, und nicht als Beleg, dass 27 Milliarden Parameter ein Spitzenmodell schlagen.

Zum Tempo gibt es eine Messung von DataCamp: 122 bis 142 Token pro Sekunde auf einer RTX 5090, allerdings mit einer speziell für Nvidia aufbereiteten Datei eines Drittanbieters und nicht mit den GGUF-Dateien aus der Tabelle.

Anleitungen, wie du Qwen3.8 mit Ollama oder llama.cpp startest, gibt es auf Deutsch inzwischen genug, unter anderem direkt bei Unsloth. Die wiederhole ich hier nicht. Ein kleines Modell ohne Grafikkarte zeige ich in [Olala mini 7A1B auf der CPU](/blog/olala-mini-7a1b-cpu-llama-cpp/).

## Was ich daraus mitnehme

Für eine Workstation oder einen Mac mit 32 GB ist Qwen3.8-27B die Veröffentlichung, mit der du diesen Herbst etwas anfangen kannst. Hy4 flash ist für Leute interessant, die ohnehin einen GPU-Server betreiben oder mieten. Für alle anderen ist es eine Nachricht und kein Download.

Bei offenen Gewichten schaue ich inzwischen zuerst auf drei Angaben: die Dateigröße der Q4-Variante, den Stand der Unterstützung in llama.cpp und die Lizenz. Die Parameterzahl in der Überschrift sagt über den Betrieb zu Hause fast nichts.

Bei der Recherche bin ich auch auf MiniMax H3 gestoßen. Das ist ein Modell für Video und Ton unter einer eigenen Community-Lizenz und damit ein anderes Thema.

## Quellen

- [tencent/Hy4-flash auf Hugging Face](https://huggingface.co/tencent/Hy4-flash), Model Card und Lizenz
- [AngelSlim/Hy4-flash-GGUF](https://huggingface.co/AngelSlim/Hy4-flash-GGUF), offizielle Quantisierungen
- [AtomicChat/Hy4-flash-GGUF](https://huggingface.co/AtomicChat/Hy4-flash-GGUF), Community-Quantisierung IQ2_XXS
- [Qwen/Qwen3.8-27B auf Hugging Face](https://huggingface.co/Qwen/Qwen3.8-27B)
- [unsloth/Qwen3.8-27B-GGUF](https://huggingface.co/unsloth/Qwen3.8-27B-GGUF)
- [Unsloth-Dokumentation zu Qwen3.8](https://unsloth.ai/docs/de/modelle/qwen3.8)
- [DataCamp: How to Run Qwen3.8-27B Locally](https://www.datacamp.com/tutorial/how-to-run-qwen3-8-27b-locally)
- [Pasquale Pillitteri: Best Local LLM 2026](https://pasqualepillitteri.it/en/news/14005/best-local-llm-2026)

**Weiterlesen:** [Qwen3-Coder lokal: Coding-Agent ohne API-Rechnung](/blog/qwen3-coder-lokal-coding-agent/)
