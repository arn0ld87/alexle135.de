---
title: 'FiSi GUI prüft dein IHK-Abschlussprojekt, mit und ohne KI'
metaDescription: 'FiSi GUI prüft Projektantrag und Doku fürs IHK-Abschlussprojekt. Ohne KI läuft alles auf deinem Gerät, mit KI übst du auch das Fachgespräch.'
summary: 'Ich habe ein Programm gebaut, das Fachinformatiker vom Projektantrag bis zum Fachgespräch begleitet. Hier steht, was es ohne KI findet, was erst die KI findet und wohin deine Daten dabei gehen.'
tldr: 'FiSi GUI prüft Antrag und Doku, rechnet die Wirtschaftlichkeit und zeigt den nächsten Schritt. Das geht ohne KI, ohne API-Key und ohne Konto. Mit KI kommen inhaltliche Rückfragen und das Üben des Fachgesprächs dazu. Das Programm ist kostenlos, steht unter MIT-Lizenz und ist noch in einem frühen Stadium.'
publishedAt: 2026-12-24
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
    answer: 'Teilweise. Die Formalien sind auf die IHK zu Leipzig ausgelegt. Für andere Kammern prüft das Programm nur nach der Ausbildungsverordnung.'
  - question: 'Ist FiSi GUI ein Angebot der IHK?'
    answer: 'Nein. Es ist mein eigenes Open-Source-Projekt. Ob deine Arbeit besteht, entscheidet der Prüfungsausschuss.'
---

Ich mache gerade die Umschulung zum Fachinformatiker für Systemintegration. Am Ende stehen Projektantrag, Projektdokumentation und Fachgespräch, und für jeden Teil gelten eigene Regeln. Dafür habe ich [FiSi GUI](https://github.com/arn0ld87/FiSi_GUI) gebaut. Es ist aus dem [Claude-Skill für die Abschlussarbeit](/blog/fisi-abschlussarbeit-skill-oberflaeche/) entstanden, über den ich Anfang Dezember geschrieben habe.

Das Programm prüft Antrag und Doku, rechnet die Wirtschaftlichkeit durch und sagt, was noch offen ist. Schreiben musst du selbst.

Es gibt zwei Arten, damit zu arbeiten: ohne KI und mit KI. Was das ausmacht, zeigt weiter unten ein Vergleich an derselben Arbeit.

## Ohne KI

So startet das Programm. Du brauchst keinen API-Key und kein Konto, und deine Unterlagen bleiben auf deinem Gerät.

Der Fahrplan zeigt immer den nächsten Schritt, dazu Termine und Checkliste.

<img src="/images/blog/fisi-gui/fahrplan.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Fahrplan in der Mac-App: nächster Schritt „Betrieb für das Projekt klären“, darunter die fünf Phasen mit Fortschritt und die Checkliste" />

Beim Antrag prüft das Programm Aufbau, offene Stellen und Stundenrahmen. In der Doku sucht es nach vergessenen Platzhaltern, Abbildungen ohne Verweis im Text, Behauptungen ohne Beleg und Floskeln. Befunde zu einer bestimmten Stelle haben eine Zeilennummer, ein Klick springt dorthin.

<img src="/images/blog/fisi-gui/rechenfehler.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Editor der Mac-App mit einem Projektantrag, darunter die Befunde: In Zeile 13 steht als Summe 40 Stunden, die Zeilen ergeben 30" />

In diesem Beispiel stehen 40 Stunden in der Summenzeile, die Phasen ergeben aber nur 30. Das Programm rechnet nach und meldet Zeile 13.

Dazu kommen Rechner für Kosten, Nutzwert, Amortisation, TCO und Strom. Sie zeigen die Formel und eine Tabelle, die du in die Doku übernehmen kannst.

<img src="/images/blog/fisi-gui/rechner.webp" width="1440" height="900" loading="lazy" decoding="async" alt="Der Amortisationsrechner in FiSi GUI mit Reglern für Investition, Einsparung und Zusatzkosten, darunter Diagramm und Tabelle" />

Die Amortisation habe ich doppelt abgesichert. Sie steht ein zweites Mal im Repo, in der Sprache [Rattle](https://github.com/anthropics/rattle) und mit maschinell geprüftem Beweis. Bei jeder Änderung vergleicht die CI beide Fassungen an 50.000 Zufallsfällen. Dabei kam ein Rundungsfehler heraus: Fiel die Amortisation genau auf eine Periodengrenze, nannte das Programm oft eine Periode zu viel. Das ist behoben.

## Mit KI

Feste Regeln finden einen leeren Platzhalter. Ob in Kapitel 3 dieselbe Zahl steht wie in Kapitel 8, sehen sie nicht. Dafür ist der KI-Modus da. Er liest den Text, stellt Rückfragen und spielt im Fachgespräch den Prüfer.

Du schaltest ihn selbst ein, je nach Variante auf einem von zwei Wegen:

- In der Web-Version trägst du einen eigenen Endpunkt mit API-Key ein, OpenAI-kompatibel oder von Anthropic.
- Auf dem eigenen Rechner nutzt das Programm die Claude CLI mit deinem Login. Sie darf erst einmal nur lesen. Dateien ändert sie erst, wenn du das freigibst.

<img src="/images/blog/fisi-gui/review-mit-claude.webp" width="1920" height="1304" loading="lazy" decoding="async" alt="Modus „Review“ in der Mac-App: Feld für das Anliegen und die Auswahl, ob Claude nur lesen oder Dateien ändern darf" />

In der Oberfläche stehen beide Arten getrennt untereinander, unter „Ohne KI“ und „Mit Claude“. Du siehst also vor jedem Start, ob eine KI beteiligt ist.

## Der Vergleich an einer Testarbeit

Um beide Modi zu testen, gibt es im Repo eine [erfundene Projektarbeit](https://github.com/arn0ld87/FiSi_GUI/tree/main/docs/testpaket-monitoring-2026-12-22). Ein Azubi namens Jonas führt darin ein Monitoring für 29 Systeme ein. Die Arbeit ist komplett mit KI geschrieben und enthält neun absichtliche Mängel.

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

Ohne KI fand das Programm fünf von neun Mängeln, mit KI alle neun. Drei der vier übrigen hat sie auch im geübten Fachgespräch abgefragt: die Systemzahl, die Amortisation und den fehlenden SMS-Test. Den zu kurzen Textteil meldet die Prüfung ohne KI nur, wenn du eine Mindestseitenzahl einträgst.

Das Ergebnis hat Grenzen. Die KI durfte auch die Projektakte lesen, und dort standen die richtigen Werte. Außerdem lief jeder Modus nur einmal. Drei KI-Läufe wurden mit zusammen 5,57 US-Dollar angezeigt, abgerechnet über das Claude-Abo.

Sinnvoll ist also diese Reihenfolge: erst ohne KI prüfen, die Befunde beheben, dann die KI den Inhalt lesen lassen.

## Wohin deine Daten gehen

In einer Projektdoku stehen oft Firmennamen, IP-Adressen und Netzpläne. Darum ist dieser Punkt wichtig.

Ohne KI verlässt nichts dein Gerät. Die Web-Version speichert im Browser, die lokale Version im Projektordner.

Mit KI gehen die gewählte Datei und die Projektakte an den Anbieter, den du eingetragen hast oder den dein Claude Code nutzt. Kläre vorher mit deinem Betrieb, ob du das darfst. Der API-Key der Web-Version liegt im `localStorage` des Browsers. Auf einem gemeinsam genutzten Rechner solltest du also keinen eintragen.

## So probierst du es aus

Am schnellsten geht es mit der [Web-Beta](https://fisi.alex-schneider.dev/). Sie läuft im Browser, du musst nichts installieren.

Installer für macOS (Apple Silicon), Windows und Linux liegen bei den [Releases](https://github.com/arn0ld87/FiSi_GUI/releases). Sie sind nicht signiert, dein Betriebssystem warnt deshalb beim ersten Start. Wie du trotzdem weiterkommst, steht in der [README](https://github.com/arn0ld87/FiSi_GUI#loslegen).

Bis auf den Rechner zeigen alle Bilder die neue native Mac-App. Die gibt es bisher nur im Quelltext zum [Selbstbauen](https://github.com/arn0ld87/FiSi_GUI/tree/main/facharbeit/mac), der Installer enthält sie noch nicht. Der Rechner im Bild ist aus der Web-Version.

Aus dem Quelltext geht es mit Python 3.11 oder neuer, weitere Pakete brauchst du nicht. Der Ablauf unter Linux und macOS mit dem mitgelieferten Beispielprojekt:

```bash
git clone https://github.com/arn0ld87/FiSi_GUI.git
cd FiSi_GUI
demo="$(mktemp -d)"
cp -R facharbeit/probelauf-8021x/. "$demo/"
python3 facharbeit/gui/fisi-gui.py --project "$demo"
```

Den Export als PDF, DOCX oder HTML gibt es nur mit dem lokalen Server. Dafür brauchst du Pandoc, für PDF zusätzlich Typst.

## Was noch fehlt

Das Programm ist in einem frühen Stadium und hat Fehler. Verlass dich bei deiner echten Abgabe noch nicht darauf. Wenn es nichts findet, heißt das auch nicht, dass du bestanden hast.

Die Formalien passen zur IHK zu Leipzig. Für andere Kammern prüft es nur nach der Ausbildungsverordnung. Neben FiSi kennt es FIAE, FIDP und FIDV, aber was Prüfer dort oft bemängeln, weiß ich noch nicht.

Wenn deine Kammer etwas anders macht oder das Programm bei dir abstürzt, schreib mir ein [Issue](https://github.com/arn0ld87/FiSi_GUI/issues/new/choose). Am meisten hilft mir die Fundstelle aus dem Merkblatt deiner Kammer.
