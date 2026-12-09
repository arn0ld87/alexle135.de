---
title: 'Was eine Kaffeepause im Coding-Agenten kostet'
metaDescription: 'Prompt-Cache bei Claude läuft nach 5 Minuten ab, bei GPT nach 30. Was eine Pause in einer langen Agenten-Sitzung kostet, mit Rechnung, und wie du die Laufzeit in Claude Code einstellst.'
summary: 'Der Prompt-Cache von Claude läuft über die API nach fünf Minuten ab. Wer in einer langen Sitzung acht Minuten Kaffee holt, zahlt den ganzen Kontext neu. Hier die Rechnung mit den aktuellen Preisen und die Einstellung in Claude Code, die das ändert.'
tags:
  - Claude Code
  - Prompt Caching
  - Kosten
  - AI-Coding
  - KI-Agenten
publishedAt: 2026-12-03
draft: false
faq:
  - question: Betrifft mich das mit einem Claude-Abo?
    answer: Kaum. Innerhalb des im Abo enthaltenen Kontingents fordert Claude Code für das Hauptgespräch von sich aus die Laufzeit von einer Stunde an. Betroffen bist du mit API-Schlüssel, über einen Cloud-Anbieter oder sobald dein Abo auf bezahlte Zusatznutzung umschaltet.
  - question: Soll ich den Cache einfach immer auf eine Stunde stellen?
    answer: Nicht blind. Cache-Schreiben kostet mit einer Stunde Laufzeit das Doppelte des normalen Eingabepreises statt das 1,25-Fache. Das lohnt sich nur, wenn du in langen Sitzungen wirklich Pausen zwischen 5 und 60 Minuten machst.
  - question: Woran sehe ich, ob mein Cache trifft?
    answer: In Claude Code zeigt /usage nach der ersten Antwort eine Zeile Prompt cache (main) mit Trefferquote und Fehlversuchen. In der API stehen die Werte in den Feldern cache_read_input_tokens und cache_creation_input_tokens der Antwort.
---

Du arbeitest seit einer Stunde mit einem Coding-Agenten an einem Refactoring. Der Kontext ist auf 200.000 Token angewachsen. Du holst Kaffee, redest kurz mit jemandem, kommst nach acht Minuten zurück und tippst „weiter“. Diese eine Nachricht kostet mit Opus 5.5 rund einen Dollar statt vier Cent.

Der Grund ist der Prompt-Cache, genauer seine Laufzeit. In den USA lief das Thema diese Woche auf Hacker News weit oben, nachdem der Gateway-Anbieter Requesty 30 Tage Abrechnungsdaten ausgewertet hatte. Auf Deutsch habe ich dazu nur die offizielle Doku gefunden. Die erklärt die Mechanik, aber nicht, was sie im Alltag kostet.

## Wie der Cache funktioniert

Ein Sprachmodell merkt sich zwischen zwei Anfragen nichts. Der Agent schickt deshalb bei jeder Nachricht das komplette Gespräch mit: Systemprompt, Projektkontext, jede Antwort, jedes Werkzeug-Ergebnis. Ohne Cache würdest du diesen wachsenden Berg jedes Mal voll bezahlen.

Mit Cache merkt sich der Anbieter den Anfang der Anfrage. Kommt die nächste Anfrage mit demselben Anfang, wird dieser Teil nur gelesen und zum Bruchteil des Preises berechnet. Neu verarbeitet wird, was hinten dazugekommen ist.

Dieser Eintrag lebt bei Claude über die API fünf Minuten. Jeder Treffer setzt die Uhr zurück. Solange du arbeitest, bleibt der Cache warm. Nach fünf Minuten Stille ist er weg, und die nächste Anfrage schreibt den gesamten Kontext neu in den Cache.

## Die Rechnung

Die Preise stehen in der Anthropic-Doku, pro Million Token:

| Modell     | Eingabe | Cache schreiben, 5 min | Cache schreiben, 1 h | Cache lesen |
| ---------- | ------- | ---------------------- | -------------------- | ----------- |
| Opus 5.5   | 4,00 $  | 5,00 $                 | 8,00 $               | 0,20 $      |
| Sonnet 5.5 | 2,00 $  | 2,50 $                 | 4,00 $               | 0,10 $      |

Schreiben kostet mit fünf Minuten Laufzeit das 1,25-Fache des Eingabepreises, mit einer Stunde das Doppelte. Lesen kostet bei diesen beiden Modellen ein Zwanzigstel.

Für 200.000 Token Kontext mit Opus 5.5 heißt das:

- Cache warm, Nachricht innerhalb von fünf Minuten: 0,2 × 0,20 $ = **0,04 $**
- Cache kalt, Nachricht nach acht Minuten: 0,2 × 5,00 $ = **1,00 $**

Faktor 25, für dieselbe Nachricht. Mit Sonnet 5.5 sind es 2 Cent gegen 50 Cent.

Requesty kommt in seinen Daten auf ähnliche Werte: Der mittlere Opus-Prompt lag dort bei 207.000 Token, ein verpasster Cache kostete im Schnitt 1,06 Dollar zusätzlich. Über alle Sitzungen gingen bei Claude 23,1 Prozent der Rechnung für das Neuaufbauen abgelaufener Caches drauf. Bei GPT waren es 9,3 Prozent.

## Warum GPT hier besser dasteht

Der Unterschied liegt fast vollständig in der Laufzeit. Laut OpenAI-Doku hält der Cache bei den aktuellen GPT-Modellen ab Werk mindestens 30 Minuten, gegen Aufpreis 12 Stunden. Die Pause von acht Minuten trifft dort also noch.

Requesty schlüsselt das auf. Pausen zwischen 5 und 30 Minuten kosteten bei Claude 15,2 Prozent der Rechnung und bei GPT 0,8 Prozent. Bei Pausen über 30 Minuten liegen beide gleichauf, weil dann beide Caches weg sind.

Zwei Einschränkungen gehören dazu. Requesty verkauft ein Gateway, das genau dieses Problem lösen soll, und es ist der Datensatz eines einzelnen Anbieters. Und auf Hacker News kam berechtigter Widerspruch: Die API wird für viel mehr genutzt als für Coding-Agenten. Für einen Chatbot mit kurzen Prompts sind fünf Minuten die günstigere Vorgabe, weil das Schreiben weniger kostet. Die Vorgabe ist also nicht falsch. Sie passt nur schlecht zu langen Sitzungen mit Denkpausen.

## Was Claude Code daraus macht

Hier wird es für die Praxis interessant, denn Claude Code entscheidet die Laufzeit pro Anfrage selbst. Die Doku nennt die Vorgaben:

| Abrechnung                                   | Hauptgespräch | Alles andere |
| -------------------------------------------- | ------------- | ------------ |
| Claude-Abo, innerhalb des Kontingents        | eine Stunde   | fünf Minuten |
| API-Schlüssel, Cloud-Anbieter, Zusatznutzung | fünf Minuten  | fünf Minuten |

Mit Abo merkst du von dem Problem also wenig. Es trifft dich, wenn du mit API-Schlüssel arbeitest, über Bedrock oder Google Cloud gehst oder dein Abo das Kontingent überschritten hat und auf bezahlte Zusatznutzung umschaltet.

Ändern lässt sich das seit Version 2.1.242 mit einer Einstellung. In `~/.claude/settings.json`:

```json
{
  "promptCacheTtl": "1h"
}
```

Oder als Umgebungsvariable für eine einzelne Sitzung:

```bash
export CLAUDE_CODE_PROMPT_CACHE_TTL=1h
```

Gültig sind nur `5m` und `1h`. Für Subagenten gibt es mit `subagentPromptCacheTtl` eine eigene Einstellung.

Welche Laufzeit tatsächlich ankommt, zeigt ein Einzelaufruf:

```bash
claude -p "hello" --output-format json
```

In der Antwort steht unter `usage.cache_creation` entweder `ephemeral_1h_input_tokens` oder `ephemeral_5m_input_tokens` mit einem Wert größer null.

Ich habe den Aufruf am 9. Dezember dreimal laufen lassen, mit Claude Code 2.1.332 und Opus 5.5:

| Einstellung                       | In den Cache geschrieben | Laufzeit | Kosten laut Ausgabe |
| --------------------------------- | ------------------------ | -------- | ------------------- |
| keine                             | 69.322 Token             | 1 h      | 0,56 $              |
| `CLAUDE_CODE_PROMPT_CACHE_TTL=5m` | 69.886 Token             | 5 min    | 0,35 $              |
| `CLAUDE_CODE_PROMPT_CACHE_TTL=1h` | 44.565 Token             | 1 h      | 0,36 $              |

Die Variable wirkt also, und die Beträge passen zur Preistabelle: 69.322 Token mal 8 Dollar pro Million sind 0,55 Dollar. Beim dritten Lauf kamen 25.199 Token schon aus dem Cache des ersten, deshalb wurde weniger geschrieben.

Die Zahlen zeigen noch etwas. Ein einziges „hello“ schreibt bei mir knapp 70.000 Token in den Cache, weil Systemprompt, Werkzeug-Definitionen und meine MCP-Server bei jeder Anfrage vorn mitgehen. Das ist der Sockel, den jeder kalte Cache mindestens kostet, noch bevor eine Zeile Code im Kontext steht. Die Kostenangabe stammt aus dem Feld `total_cost_usd` der Ausgabe.

Wer über ein eigenes Gateway mit `ANTHROPIC_BASE_URL` geht, muss darauf achten, dass der Header `anthropic-beta` unverändert durchgereicht wird. Ein Teil der Anforderung für die Stunde steckt dort drin.

## Wann sich die Stunde lohnt

Die längere Laufzeit ist nicht geschenkt. Jedes Token, das neu in den Cache geschrieben wird, kostet dann das Doppelte statt das 1,25-Fache. Bei Opus 5.5 sind das 3 Dollar mehr pro Million geschriebener Token.

Die Gegenrechnung für meine 200.000 Token: Die ganze Sitzung mit einer Stunde Laufzeit zu schreiben kostet 0,60 Dollar Aufpreis. Eine einzige vermiedene Pause spart 0,96 Dollar. Ab der ersten Pause zwischen 5 und 60 Minuten bin ich im Plus.

Ohne Pause zahle ich drauf. Das deckt sich mit Requestys Test: Die Stunde pauschal für alles einzuschalten machte dort 87 bis 89 Prozent der Sitzungen teurer, weil die meisten Sitzungen kurz sind und nie eine Pause sehen.

Meine Faustregel daraus:

- Lange Sitzungen, in denen du Code liest, Tests abwartest oder nachdenkst: `1h`.
- Kurze Aufträge und Skripte, die ohne Unterbrechung durchlaufen: bei `5m` bleiben.
- Nicht mitten in der Sitzung umschalten. Der Wechsel auf eine Stunde schreibt laut Requestys Test den ganzen Prompt zum doppelten Preis neu.

## Was den Cache sonst noch kippt

Die Pause ist nur ein Auslöser. Der Cache hängt am exakten Anfang der Anfrage, und alles, was diesen Anfang ändert, macht den Rest ungültig. Die Claude-Code-Doku nennt die häufigsten Fälle:

- Modell wechseln: Jedes Modell hat seinen eigenen Cache. Der Wechsel mitten in der Aufgabe berechnet alles neu.
- MCP-Server verbinden oder trennen, wenn die Werkzeugsuche aus ist. Dann ändern sich die Werkzeug-Definitionen ganz vorn in der Anfrage.
- `/compact`: Das Zusammenfassen ersetzt den Verlauf, der nächste Zug baut den Cache neu auf. Leg es an eine natürliche Pause zwischen zwei Aufgaben.
- Ein Update: Eine neue Version bringt meist einen geänderten Systemprompt mit. Der erste Zug danach ist ungecacht.

Wer seinen [Kontext ohnehin klein hält](/blog/context-mode-claude-code-token-sparen/), zahlt bei jedem dieser Fälle weniger. Ein kalter Cache über 60.000 Token tut deutlich weniger weh als einer über 200.000.

Ein Tipp aus dem Netz, den ich nicht weitergebe: die „270-Sekunden-Regel“. Sie geistert durch mehrere englische Artikel und stammt aus einem Code-Kommentar ohne Quelle. Dokumentiert sind fünf Minuten.

## Quellen

- [Anthropic: Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), Preise und Laufzeiten
- [Claude Code: How Claude Code uses prompt caching](https://code.claude.com/docs/en/prompt-caching), Vorgaben und Einstellungen
- [OpenAI: Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)
- [Requesty: Claude 5-minute prompt cache vs GPT 30-minute cache](https://www.requesty.ai/blog/claude-5-minute-prompt-cache), 1. Dezember 2026
- [Diskussion auf Hacker News](https://news.ycombinator.com/item?id=50717029)
