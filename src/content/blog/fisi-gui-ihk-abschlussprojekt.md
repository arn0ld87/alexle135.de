---
title: 'FiSi GUI prüft dein IHK-Abschlussprojekt, mit und ohne KI'
metaDescription: 'FiSi GUI prüft Projektantrag und Doku fürs IHK-Abschlussprojekt. Ohne KI läuft alles auf deinem Gerät, mit KI übst du auch das Fachgespräch.'
summary: 'Mein Prüfwerkzeug fürs IHK-Abschlussprojekt findet ohne KI fünf von neun eingebauten Fehlern, mit KI alle neun. Was das heißt, wohin deine Daten gehen und was noch nicht geht.'
tldr: 'FiSi GUI prüft Antrag und Doku und rechnet die Wirtschaftlichkeit nach, ohne KI, API-Key oder Konto. Fürs Fachgespräch und für inhaltliche Fehler kannst du eine KI dazuschalten. Kostenlos, MIT-Lizenz, noch voller Baustellen.'
publishedAt: 2026-12-24
updatedAt: 2026-12-28
format: 'Projektbericht'
tags:
  - FiSi
  - IHK
  - Abschlussprojekt
  - Open Source
  - KI
author: Alexander Schneider
heroImage: ../../assets/blog/fisi-gui-pruefen.webp
heroImageAlt: 'FiSi GUI als Mac-App, Phase „Prüfen“: links die Phasen, in der Mitte die Werkzeuge getrennt nach „Ohne KI“ und „Mit Claude“'
faq:
  - question: 'Brauche ich für FiSi GUI eine KI oder einen API-Key?'
    answer: 'Nein. Prüfungen, Rechner, Vorlagen und Fahrplan laufen ohne KI und ohne Konto. Eine KI brauchst du nur für inhaltliche Rückfragen und zum Üben des Fachgesprächs.'
  - question: 'Wohin gehen meine Unterlagen?'
    answer: 'Ohne KI verlässt nichts dein Gerät. Mit KI gehen die gewählte Datei und die Projektakte an den Anbieter, den du selbst einträgst, oder an den Anbieter, den dein Claude Code nutzt.'
  - question: 'Funktioniert das auch für andere Kammern als Leipzig?'
    answer: 'Ja. Seit Version 0.5.1 wählst du deine Kammer selbst aus. Für 17 IHKs sind öffentliche Vorgaben zur Systemintegration hinterlegt. Bei „Andere Kammer“ gilt die Ausbildungsverordnung.'
  - question: 'Ist FiSi GUI ein Angebot der IHK?'
    answer: 'Nein. Es ist mein eigenes Open-Source-Projekt. Ob deine Arbeit besteht, entscheidet der Prüfungsausschuss.'
---

40 Stunden stehen in der Summenzeile, die Phasen darüber ergeben 30. So ein Fehler im Projektantrag ist schnell passiert, und man überliest ihn auch beim fünften Mal. Ein Skript überliest ihn nicht.

<img src="/images/blog/fisi-gui/rechenfehler.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Editor der Mac-App mit einem Projektantrag, darunter die Befunde: In Zeile 13 steht als Summe 40 Stunden, die Zeilen ergeben 30" />

Meine eigene Abschlussprüfung steht 2027 an. Anfang Dezember war das noch ein [Claude-Skill für die Abschlussarbeit](#angefangen-hat-es-als-claude-skill) mit einer kleinen Oberfläche dazu. Daraus ist [FiSi GUI](https://github.com/arn0ld87/FiSi_GUI) geworden. Es geht mit dir vom Antrag bis zum Fachgespräch und meckert unterwegs. Schreiben musst du selbst.

## Ohne KI

Das ist der Normalfall. Kein API-Key, kein Konto, und deine Unterlagen bleiben auf deinem Gerät.

Im Antrag rechnet das Tool die Stunden nach und meldet, was fehlt. Was in den Antrag gehört und wie die Prüfung abläuft, steht auf der Seite [Projektantrag prüfen](/projekte/fisi-gui/). In der Doku findet es vergessene Platzhalter, Abbildungen, die im Text nie vorkommen, und Behauptungen ohne Beleg. Floskeln auch. Wo ein Befund an einer bestimmten Zeile hängt, springst du mit einem Klick hin.

Wer nicht weiß, wo er anfangen soll, schaut in den Fahrplan. Oben steht immer nur der nächste Schritt.

<img src="/images/blog/fisi-gui/fahrplan.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Fahrplan in der Mac-App: nächster Schritt „Betrieb für das Projekt klären“, darunter die fünf Phasen mit Fortschritt und die Checkliste" />

Für die Wirtschaftlichkeit gibt es Rechner: Projektkosten, Nutzwert, Amortisation, TCO, Strom. Die Tabelle daraus kannst du in die Doku übernehmen, die Formel steht daneben. Erklären musst du sie im Fachgespräch trotzdem.

<img src="/images/blog/fisi-gui/rechner.webp" width="1440" height="900" loading="lazy" decoding="async" alt="Der Amortisationsrechner in FiSi GUI mit Reglern für Investition, Einsparung und Zusatzkosten, darunter Diagramm und Tabelle" />

Bei der Amortisation habe ich es übertrieben. Die Rechnung liegt ein zweites Mal im Repo, geschrieben in [Rattle](https://github.com/anthropics/rattle) und mit maschinell geprüftem Beweis. Die CI lässt beide Fassungen bei jeder Änderung mit 50.000 Zufallsfällen gegeneinander antreten. Klingt nach Overkill, hat aber einen echten Fehler gefunden: Ging die Rechnung genau auf einer Periodengrenze auf, kam oft eine Periode zu viel heraus. Ist behoben.

## Mit KI

Regeln sind stur. Sie finden `[[OFFEN]]`, aber sie merken nicht, dass du in Kapitel 3 von 29 Systemen schreibst und in Kapitel 8 von 27. Dafür kannst du eine KI dazuschalten. Sie liest den Text, stellt Rückfragen und spielt im Fachgespräch den Prüfer.

Im Browser trägst du dafür deinen eigenen Endpunkt mit API-Key ein, OpenAI-kompatibel oder von Anthropic. Auf dem eigenen Rechner läuft es über die Claude CLI mit deinem Login.

<img src="/images/blog/fisi-gui/review-mit-claude.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Modus „Review“ in der Mac-App: Feld für das Anliegen und die Auswahl, ob Claude nur lesen oder Dateien ändern darf" />

Claude darf dabei erst einmal nur lesen. Wer „Dateien ändern“ anklickt, lässt es an die eigene Doku. Und weil die Liste links nach „Ohne KI“ und „Mit Claude“ getrennt ist, startest du die KI nicht aus Versehen.

## Neun Fehler, zwei Durchgänge

Im Repo liegt eine [erfundene Projektarbeit](https://github.com/arn0ld87/FiSi_GUI/tree/main/docs/testpaket-monitoring-2026-12-22): Azubi Jonas führt ein Monitoring für 29 Systeme ein. Text, Zahlen und Bilder stammen komplett von einer KI, und neun Mängel sind mit Absicht drin.

| Mangel in der Doku                                            | Ohne KI | Mit KI |
| ------------------------------------------------------------- | ------- | ------ |
| 27 Systeme statt 29                                           | nein    | ja     |
| Amortisation falsch, laufende Kosten vergessen                | nein    | ja     |
| SMS-Alarm nie getestet, trotzdem „alle Anforderungen erfüllt“ | nein    | ja     |
| vier verschiedene Datumsformate                               | nein    | ja     |
| Abbildung 2 im Text nie erwähnt                               | ja      | ja     |
| „79 % gesenkt“ ist nur geschätzt                              | ja      | ja     |
| Floskel „reibungslos“                                         | ja      | ja     |
| Textteil zu kurz                                              | ja      | ja     |
| zwei offene Platzhalter                                       | ja      | ja     |

Fünf von neun ohne KI, neun von neun mit. Was die Skripte übersehen haben, ist vor allem Inhalt: die falsche Amortisation, die falsche Systemzahl, der SMS-Alarm, den Jonas nie getestet hat. Nach genau diesen drei Punkten hat die KI im geübten Fachgespräch auch gefragt.

So glatt, wie das klingt, ist es nicht. Die KI durfte die Projektakte mitlesen, und da standen die richtigen Werte drin. Jeder Modus lief auch nur einmal. Den zu kurzen Textteil melden die Skripte nur, wenn du eine Mindestseitenzahl einträgst. Und kostenlos ist die KI nicht: Für die drei Läufe standen am Ende 5,57 Dollar auf der Anzeige, bei mir über das Claude-Abo.

Ich würde erst die Skripte laufen lassen und alles beheben, was sie finden. Danach die KI. Sonst bezahlst du sie dafür, dass sie Platzhalter zählt.

## Wohin deine Daten gehen

In so einer Doku stehen Firmennamen, IP-Adressen und Netzpläne. Ohne KI bleibt das im Browser oder in deinem Projektordner.

Mit KI gehen die gewählte Datei und die Projektakte an den Anbieter, den du eingetragen hast oder den dein Claude Code nutzt. Klär das vorher mit deinem Betrieb. Den API-Key legt die Web-Version im `localStorage` ab, auf dem Schulrechner hat er also nichts verloren.

## Ausprobieren

Die [Web-Beta](https://fisi.alex-schneider.dev/) läuft im Browser, ohne Installation. Bei den [Releases](https://github.com/arn0ld87/FiSi_GUI/releases) liegen Installer für macOS, Windows und Linux. Signiert sind die nicht, dein System wird also warnen. Was du dann anklickst, steht in der [README](https://github.com/arn0ld87/FiSi_GUI#loslegen).

Oder aus dem Quelltext, hier für Linux und macOS mit dem Beispielprojekt. Python ab 3.11 reicht:

```bash
git clone https://github.com/arn0ld87/FiSi_GUI.git
cd FiSi_GUI
demo="$(mktemp -d)"
cp -R facharbeit/probelauf-8021x/. "$demo/"
python3 facharbeit/gui/fisi-gui.py --project "$demo"
```

PDF, DOCX und HTML exportiert die Web-Version nicht, dafür brauchst du eine der Apps. Unter Windows und Linux müssen Python und Claude Code installiert sein. Dazu kommt überall Pandoc, für PDF auch Typst.

Die Screenshots zeigen übrigens die neue Mac-App, nur der Rechner stammt aus der Web-Version. Es gibt sie als Download. Sie braucht macOS 26, einen Mac mit Apple-Chip und Python ab 3.10. Für ältere Macs nimm die Web-Beta.

## Angefangen hat es als Claude-Skill

Der Vorgänger ist ein Skill für Claude Code. Er liegt mit eigener Oberfläche weiter [auf GitHub](https://github.com/arn0ld87/fisi-abschlussarbeit-skill), unter MIT-Lizenz. Wenn du lieber im Terminal arbeitest, bekommst du dort zwölf Befehle, zum Beispiel:

| Befehl                | Wofür                                                |
| --------------------- | ---------------------------------------------------- |
| `/fisi-plan`          | Projektidee auf Machbarkeit prüfen                   |
| `/fisi-antrag`        | Projektantrag aufsetzen                              |
| `/fisi-review`        | Gesamtprüfung nach zwölf Kriterien mit Schweregraden |
| `/fisi-redteam`       | der unangenehme Prüfer, der Widersprüche sucht       |
| `/fisi-fachgespraech` | Fachgespräch üben, Antworten werden bewertet         |
| `/fisi-export`        | Markdown nach DOCX, PDF oder HTML                    |

Fehlt in deiner Doku ein Messwert, schreibt der Skill `[[PRÜFEN]]` hin und fragt nach, statt etwas zu erfinden. Das ist Absicht, denn im Fachgespräch sitzt du allein vor den Prüfern.

Die Prüfskripte darin laufen auch ohne KI, etwa `check_antrag.py` für die Stunden im Zeitplan. Exit-Code 0 heißt dort nur, dass die Rechnung stimmt. Exit-Code 2 heißt, dass gar nichts geprüft wurde, zum Beispiel bei einem gescannten PDF ohne Text.

Die Vorgaben habe ich aus der [Ausbildungsverordnung](https://www.gesetze-im-internet.de/fiausbv/BJNR025000020.html) und den Merkblättern der IHK zu Leipzig, vor allem [MB 04-111 zur Abschlussprüfung](https://www.leipzig.ihk.de/mb-04-111/) und [MB 04-149 zur Abgabe der Doku](https://www.leipzig.ihk.de/mb-04-149-abgabe-der-projektdokumentation/). Ob und wie du KI-Hilfe kennzeichnen musst, regelt deine Kammer. In Leipzig steht das in [MB 04-122](https://www.leipzig.ihk.de/mb-04-122/). Lies es, bevor du anfängst.

## Was noch nicht geht

Verlass dich bei der echten Abgabe noch nicht darauf. Das Tool ist jung und hat Fehler. Null Befunde heißen, dass es nichts gefunden hat. Bestanden hast du damit noch nicht, und eine Prognose dazu gibt das Programm auch nicht mehr ab.

Seit Version 0.5.1 wählst du deine Kammer selbst: eine von 17 IHKs oder „Andere Kammer“. Vorausgewählt ist nichts. Prüfungen und KI bekommen dann nur die Vorgaben dieser Kammer, und bei „Andere Kammer“ gilt die Ausbildungsverordnung. Am meisten weiß das Programm über Leipzig, denn nur von dort habe ich Fristen und Checklisten hinterlegt. Lies deshalb immer auch das Merkblatt deiner Kammer. FIAE, FIDP und FIDV kannst du auswählen, aber was Prüfer dort gern bemängeln, weiß ich schlicht nicht.

Wenn deine Kammer etwas anders will, schreib mir ein [Issue](https://github.com/arn0ld87/FiSi_GUI/issues/new/choose), am liebsten mit der Stelle aus dem Merkblatt.
