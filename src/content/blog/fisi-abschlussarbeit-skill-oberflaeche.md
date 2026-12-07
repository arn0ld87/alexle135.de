---
title: 'Ein Claude-Skill für die FISI-Abschlussarbeit, jetzt mit Oberfläche'
metaDescription: 'Claude-Skill für Projektantrag, Projektdokumentation und Fachgespräch der FISI-Abschlussprüfung, mit lokaler Web-Oberfläche und Prüfskripten ohne KI. Download auf GitHub.'
summary: 'Mein Skill für Projektantrag, Projektdokumentation und Fachgespräch hat eine lokale Web-Oberfläche bekommen. Die Prüfskripte laufen darin auch ganz ohne KI. Was drin ist, wie du es startest und wo die Grenzen liegen.'
tags:
  - FISI
  - IHK
  - Abschlussprüfung
  - Claude Code
  - Skills
  - Python
heroImage: ../../assets/blog/fisi-abschlussarbeit-skill-oberflaeche.webp
heroImageAlt: 'Web-Oberfläche des Skills: links die Modi von Planen bis Export, rechts der Modus IHK-Prüfung mit Dateifeld, Anliegen und der lokalen Antragsprüfung ohne KI'
publishedAt: 2026-12-05
draft: false
faq:
  - question: Schreibt der Skill die Projektdokumentation für mich?
    answer: Nein. Er plant mit dir, prüft deinen Text und stellt Rückfragen. Fehlende Messwerte, Belege und Vorgaben markiert er als Platzhalter, statt sie zu erfinden. Autor bleibst du, und das musst du im Fachgespräch auch vertreten können.
  - question: Brauche ich Claude Code für die Oberfläche?
    answer: Für die Läufe mit Claude ja. Die lokalen Prüfungen für Antrag, Doku und Wirtschaftlichkeit laufen ohne KI und ohne Internet, dafür reicht Python 3.10 oder neuer.
  - question: Gilt das auch für andere IHKs als Leipzig?
    answer: Nur eingeschränkt. Geprüft sind die Vorgaben der IHK zu Leipzig. Für andere Kammern deckt der Skill die Verordnung und die allgemeinen Grundsätze ab, regionale Details fehlen. Den Stundenrahmen der Antragsprüfung kannst du mit --max-stunden anpassen.
---

Meine Abschlussprüfung steht 2027 an. In Projektanträgen und Dokumentationen tauchen immer wieder dieselben Fehler auf: Die Stunden im Zeitplan ergeben nicht die Summe, die oben drüber steht. Messwerte stehen ohne Nachweis da. Ein Passwort aus dem Testsystem hat es bis in die Doku geschafft.

Dafür habe ich den Skill `abschlussarbeit` gebaut. Er begleitet Projektantrag, Projektdokumentation, Präsentation und Fachgespräch. Neu ist eine Oberfläche im Browser, damit niemand zwölf Slash-Commands auswendig lernen muss.

**Download:** [github.com/arn0ld87/fisi-abschlussarbeit-skill](https://github.com/arn0ld87/fisi-abschlussarbeit-skill) Das fertige Paket für claude.ai liegt als Zip im [Release v1.5.3](https://github.com/arn0ld87/fisi-abschlussarbeit-skill/releases/tag/v1.5.3).

Das Ganze steht unter der MIT-Lizenz. Nimm es, bau es um, passe es an deine IHK an.

## Was der Skill macht und was nicht

Er ist ein Arbeits- und Review-Assistent. Projekte erfindet er nicht. Wenn in deiner Doku ein Messwert fehlt, schreibt er `[[PRÜFEN]]` hin und fragt nach. Das ist Absicht, denn im Fachgespräch sitzt du allein vor den Prüfern.

Die Vorgaben stammen von der IHK zu Leipzig, mit Quelle und Abrufdatum in einer eigenen Referenzdatei. Was ich nicht belegen konnte, ist als offen markiert. Dazu gehören die Pflichtfelder des Online-Antrags, weil das Portal eine Anmeldung verlangt.

Die Modi im Überblick:

| Modus                 | Wofür                                                   |
| --------------------- | ------------------------------------------------------- |
| `/fisi-plan`          | Projektidee auf Machbarkeit prüfen, Projektakte anlegen |
| `/fisi-antrag`        | Projektantrag aufsetzen                                 |
| `/fisi-write`         | Einen Abschnitt erarbeiten, aus deinen Notizen          |
| `/fisi-style`         | Stil eines Abschnitts prüfen                            |
| `/fisi-ihk`           | Antrag oder Doku gegen die IHK-Vorgaben prüfen          |
| `/fisi-techcheck`     | Technische Aussagen, Konfigurationen, Rechnungen        |
| `/fisi-review`        | Gesamtprüfung nach zwölf Kriterien mit Schweregraden    |
| `/fisi-redteam`       | Der unangenehme Prüfer, der Widersprüche sucht          |
| `/fisi-check`         | Abschlusskontrolle vor der Abgabe                       |
| `/fisi-fachgespraech` | Fachgespräch üben, Antworten werden bewertet            |
| `/fisi-sources`       | Quellen und Zitate prüfen                               |
| `/fisi-export`        | Markdown nach DOCX, PDF oder HTML                       |

## Die Oberfläche

Die Oberfläche ist ein Python-Programm, das einen Webserver auf `127.0.0.1` startet und den Browser öffnet. Sie braucht nur die Standardbibliothek, also kein `pip install`.

```bash
git clone https://github.com/arn0ld87/fisi-abschlussarbeit-skill.git
cd fisi-abschlussarbeit-skill

# Skill für Claude Code installieren
ln -s "$PWD/abschlussarbeit" ~/.claude/skills/abschlussarbeit

# --project ist der Ordner mit deinen Unterlagen
python3 gui/fisi-gui.py --project ~/Projekte/mein-ihk-projekt
```

Links wählst du den Modus, rechts die Datei und dein Anliegen. „Mit Claude starten“ ruft Claude Code ohne Terminalfenster auf und zeigt die Antwort fortlaufend an. Im Fachgespräch kannst du danach im selben Gespräch antworten.

Zwei Schalter waren mir wichtig. Der erste regelt, was Claude darf: nur lesen und die Skill-Skripte ausführen, oder zusätzlich Dateien im Projektordner ändern. Voreingestellt ist „nur lesen“. Der zweite heißt „Prompt kopieren“ und ist für alle ohne Claude Code gedacht. Der Text lässt sich dann in claude.ai einfügen.

Neun der zwölf Modi sind in der Oberfläche. `/fisi-antrag`, `/fisi-style` und `/fisi-check` gibt es bisher nur als Slash-Command.

## Prüfen ohne KI

Ein Teil braucht gar kein Sprachmodell. Drei Skripte rechnen und suchen stur nach Regeln:

- `check_antrag.py` zählt die Stunden im Zeitplan nach, prüft den Rahmen von 40 Stunden und meldet, wenn Teilaufgaben nicht zur Phasensumme passen.
- `check_doc.py` sucht offene Platzhalter, Floskeln, Behauptungen ohne Beleg und mögliche Geheimnisse wie Passwörter oder öffentliche IP-Adressen. Die Seitenzahl schätzt es über die Wortzahl.
- `wirtschaftlichkeit.py` rechnet Amortisation, Nutzwertanalyse, Projektkosten, TCO und Stromkosten nach.

So sieht ein Lauf über den Beispielantrag aus dem Repo aus, hier gekürzt:

```text
$ python3 abschlussarbeit/scripts/check_antrag.py antrag.md
Gesamtaufwand: 40 h (Rahmen 40 h; weniger ist kein Fehler)
  Z55: 5 h – Analyse
  Z56: 7 h – Konzept
  Z57: 3 h – Detailplanung
  Z58: 11 h – Umsetzung
  Z59: 5 h – Test und Qualitätssicherung
  Z60: 3 h – Übergabe
  Z61: 4 h – Projektdokumentation
  Z62: 2 h – Puffer

Exit-Code 0: kein Rechen-/Rahmenbefund; kein Urteil über die Genehmigungsfähigkeit.
```

Die letzte Zeile steht da nicht zufällig. Exit-Code 0 heißt nur, dass die Rechnung stimmt. Ob der Antrag genehmigt wird, entscheidet der Prüfungsausschuss. Exit-Code 2 heißt, dass gar nichts geprüft wurde, zum Beispiel bei einem gescannten PDF ohne Textebene. Die Oberfläche erklärt den Code bei jedem Lauf dazu.

## Sicherheit der Oberfläche

Ein lokaler Webserver, der Programme starten kann, ist ein Angriffsziel für jede Webseite, die du nebenbei offen hast. Deshalb:

- Der Server lauscht nur auf `127.0.0.1` und weist fremde `Host`-Header ab. Das schließt DNS-Rebinding aus.
- Jede Anfrage braucht ein Zufallstoken. Es steht im Fragment der Startadresse hinter dem `#` und landet damit nicht in Logs.
- Dateipfade müssen im Projektordner liegen. `../../etc/passwd` wird abgewiesen, das ist getestet.
- Skripte laufen ohne Shell, mit einer festen Argumentliste.

## Getestet

Der Skill hat 94 Tests für die Skripte, die Oberfläche 25. Die HTTP-Tests der Oberfläche laufen gegen ein nachgebautes `claude`, damit beim Testen keine Kosten entstehen.

```bash
python3 abschlussarbeit/tests/test_scripts.py
python3 gui/tests/test_gui.py
```

Elf der 94 Tests werden übersprungen, wenn Pandoc, Typst oder poppler fehlen. Die brauchst du nur für den Export und für DOCX- oder PDF-Eingaben.

## Grenzen

Alle Bewertungen sind Simulationen. Eine Note sagt der Skill nicht voraus, und was er im Fachgespräch fragt, ist nicht das, was deine Prüfer fragen werden.

Die Stichwortprüfung im Antrag zeigt, ob ein Thema vorkommt. Ob es gut behandelt ist, erkennt sie nicht. Die Floskel- und Belegprüfung ist eine Heuristik mit falschen Treffern in beide Richtungen.

Zwei Unterlagen der IHK zu Leipzig liegen nicht im öffentlichen Repo, das Merkblatt als Ausdruck und der Wortlaut einer Prüfer-Checkliste. Die Fundstellen stehen in `abschlussarbeit/research/quellen.md`.

Und zur KI-Frage: Ob und wie du KI-Hilfe in der Projektarbeit kennzeichnen musst, regelt deine IHK. In Leipzig steht das im Merkblatt MB 04-122. Lies es, bevor du anfängst.

## Quellen

- [FIAusbV, Verordnung über die Berufsausbildung zum Fachinformatiker](https://www.gesetze-im-internet.de/fiausbv/BJNR025000020.html)
- [IHK zu Leipzig, Merkblatt MB 04-111 zur Abschlussprüfung FISI](https://www.leipzig.ihk.de/mb-04-111/)
- [IHK zu Leipzig, MB 04-149 zur Abgabe der Projektdokumentation](https://www.leipzig.ihk.de/mb-04-149-abgabe-der-projektdokumentation/)
- [IHK zu Leipzig, MB 04-122 zu Hilfsmitteln und KI](https://www.leipzig.ihk.de/mb-04-122/)

**Weiterlesen:** [Eigene Claude-Code-Skills bauen: SKILL.md & Bundling](/blog/eigene-claude-code-skills-bauen-bundling/)
