---
title: 'FiSi GUI: Prüfwerkzeug fürs IHK-Abschlussprojekt'
category: Web
summary: 'Für Prüflinge im Beruf Fachinformatiker Systemintegration: rechnet den Projektantrag nach, findet in der Dokumentation offene Platzhalter, Lücken in der Gliederung und zu viele Seiten und übt mit Dir das Fachgespräch. Open-Source-Beta.'
tags:
  - FiSi
  - IHK
  - Abschlussprojekt
  - Open Source
techStack: ['Python', 'Rattle']
meinTeil: 'Ich habe Prüfskripte und Oberfläche gebaut, die Vorgaben von 17 IHKs hinterlegt und die Amortisationsrechnung ein zweites Mal in Rattle geschrieben, mit maschinell geprüftem Beweis.'
heroImage: ../../assets/projects/fisi-gui-antrag-befunde.webp
heroImageAlt: 'Projektantrag im Editor von FiSi GUI, darunter die Befunde: Die Summenzeile nennt 40 Stunden, die Zeilen ergeben 30'
publishedAt: 2026-12-24
status: in-progress
landingpage:
  titel: 'Projektantrag prüfen: kostenlos und ohne Anmeldung'
  beschreibung: 'Projektantrag für das IHK-Abschlussprojekt prüfen: Das Werkzeug rechnet die Stunden nach und zeigt, was fehlt. Für Fachinformatiker, direkt im Browser.'
  einstieg: 'Du hast den Antrag fürs IHK-Abschlussprojekt geschrieben? FiSi GUI rechnet die Stunden nach und zeigt Dir, welche Punkte fehlen. Im Browser, ohne Konto, und Dein Antrag bleibt auf Deinem Gerät.'
  nebenlink:
    label: 'Als App laden'
    href: '#als-app-laden'
appLabel: 'Antrag jetzt prüfen'
demoUrl: https://fisi.alex-schneider.dev/
repoUrl: https://github.com/arn0ld87/FiSi_GUI
objekt: pruefplatz
---

## Was die Prüfung findet

Das Bild oben zeigt einen kurzen Beispielantrag. In der Summenzeile stehen 40 Stunden, die Phasen ergeben 30. Das Werkzeug nennt die Zeile und listet auf, was im Antrag sonst noch fehlt.

Es sucht nach:

- falschen Summen im Zeitplan und mehr Stunden, als Deine Fachrichtung erlaubt
- vergessenen Platzhaltern und leeren Feldern
- Abgrenzung und Schnittstellen des Projekts
- einem Vergleich von Alternativen und einer Aussage zur Wirtschaftlichkeit
- Tests, Übergabe und Dokumentation für Kunden oder Admins
- Mengenangaben, zum Beispiel wie viele Nutzer oder Server betroffen sind

Bei den inhaltlichen Punkten sucht es nach Stichworten. Es merkt also, ob ein Thema vorkommt. Ob Du es gut begründet hast, musst Du selbst beurteilen oder jemanden fragen, der sich auskennt.

## So prüfst Du Deinen Antrag

1. [Web-Beta öffnen](https://fisi.alex-schneider.dev/). Eine Installation brauchst Du nicht.
2. Deine Datei hinzufügen: Word, PDF, Markdown oder Text.
3. Deine Kammer auswählen. Steht sie nicht in der Liste, nimm „Andere Kammer“.
4. „Antrag nachrechnen“ starten und die Befunde durchgehen.

Nimm lieber Word als PDF. In einer PDF gehen Tabellen beim Auslesen oft kaputt, deshalb sind Summen dort nur ein Hinweis.

## Als App laden

Für die Antragsprüfung reicht der Browser. Die App arbeitet direkt in Deinem Projektordner und kann PDF, Word und HTML exportieren. Aktuell ist Version 0.5.1, eine Testversion:

| System               | Download                                                                                                                            | Du brauchst                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Mac                  | [DMG für macOS 26 (5 MB)](https://github.com/arn0ld87/FiSi_GUI/releases/download/desktop-v0.5.1/FISI-GUI_0.5.1_macos26_aarch64.dmg) | macOS 26, Apple-Chip, Python ab 3.10    |
| Windows              | [Installer (10 MB)](https://github.com/arn0ld87/FiSi_GUI/releases/download/desktop-v0.5.1/FISI-GUI_0.5.1_x64-setup.exe)             | 64-Bit-Windows                          |
| Linux, Debian/Ubuntu | [DEB-Paket (11 MB)](https://github.com/arn0ld87/FiSi_GUI/releases/download/desktop-v0.5.1/FISI-GUI_0.5.1_amd64.deb)                 | 64-Bit-PC (x86)                         |
| Linux, andere        | [AppImage (89 MB)](https://github.com/arn0ld87/FiSi_GUI/releases/download/desktop-v0.5.1/FISI-GUI_0.5.1_amd64.AppImage)             | 64-Bit-PC (x86)                         |
| Älterer Mac          | [bisherige App (10 MB)](https://github.com/arn0ld87/FiSi_GUI/releases/download/desktop-v0.5.1/FISI-GUI_0.5.1_aarch64.dmg)           | Apple-Chip; wird nicht weiterentwickelt |

Für Export und KI mit Claude Code brauchst Du unter Windows und Linux zusätzlich Python ab 3.10 und Claude Code. Der Export braucht überall [Pandoc](https://pandoc.org/installing.html), für PDF auch [Typst](https://typst.app).

Die Apps sind nicht signiert, deshalb warnt Dein System beim ersten Start:

- **Mac:** App einmal starten, dann in den Systemeinstellungen unter „Datenschutz & Sicherheit“ auf „Dennoch öffnen“ klicken.
- **Windows:** „Weitere Informationen“, dann „Trotzdem ausführen“.
- **Linux:** Das DEB-Paket installieren oder das AppImage ausführbar machen und starten.

Neuere und ältere Versionen liegen auf der [Release-Seite bei GitHub](https://github.com/arn0ld87/FiSi_GUI/releases).

## Was in den Projektantrag gehört

Die [Ausbildungsverordnung (§ 20 FIAusbV)](https://www.gesetze-im-internet.de/fiausbv/__20.html) verlangt für die Systemintegration drei Dinge: Ausgangssituation, Projektziel und Zeitplanung. Genehmigt sein muss das Ganze, bevor Du mit dem Projekt anfängst.

Die meisten Felder im Formular kommen von Deiner Kammer. Welche es sind, steht im Portal oder im Merkblatt Deiner IHK, und das gilt im Zweifel vor allem, was Du hier liest.

### Ausgangssituation

Schreib, wie es heute läuft und was daran stört. Dazu gehört, wer den Auftrag gibt und wie groß die Sache ist: „29 Server an zwei Standorten“ hilft mehr als „mehrere Server“.

### Projektziel

Nach zwei Sätzen sollte klar sein, was es am Ende gibt, das es vorher nicht gab. Schreib auch dazu, was nicht zu Deinem Projekt gehört.

Leg Dich dabei nicht zu früh auf ein Produkt fest. Du sollst zeigen, dass Du Lösungen vergleichen kannst. Steht der Sieger schon im Titel, gibt es nichts mehr zu vergleichen.

### Zeitplanung

In der Systemintegration sind es höchstens 40 Stunden, und die Dokumentation zählt mit. Weniger ist erlaubt. In der Anwendungsentwicklung gelten 80 Stunden.

So könnte ein Plan für 40 Stunden aussehen. Die Aufteilung ist mein Beispiel, vorgeschrieben ist sie nirgends:

| Phase                 | Stunden |
| --------------------- | ------- |
| Analyse               | 5       |
| Konzept und Vergleich | 7       |
| Umsetzung             | 11      |
| Test                  | 5       |
| Übergabe              | 3       |
| Dokumentation         | 7       |
| Puffer                | 2       |
| Summe                 | 40      |

Der Puffer gehört in die 40 Stunden hinein. Obendrauf gibt es nichts.

## Ohne KI, und mit, wenn Du willst

Die Antragsprüfung kommt ohne KI aus. Deine Datei wird im Browser geprüft und nirgendwohin hochgeladen.

Du kannst eine KI dazuschalten, die den Text liest und im Fachgespräch den Prüfer spielt. Dafür trägst Du einen eigenen API-Key ein. Der Antrag geht dann an diesen Anbieter. Klär vorher mit Deinem Betrieb, ob das in Ordnung ist.

## Nach dem Antrag

FiSi GUI prüft auch die Projektdokumentation, rechnet die Wirtschaftlichkeit durch und übt mit Dir das Fachgespräch. Wie gut das in einem Testlauf mit neun eingebauten Fehlern geklappt hat, steht im [Blogartikel zu FiSi GUI](/blog/fisi-gui-ihk-abschlussprojekt/). Was Dir auf dem Weg dahin sonst noch hilft, sammle ich im [FISI-Lernpfad](/fisi/).

## Häufige Fragen

### Ist das ein Angebot der IHK?

Nein. Ich bin selbst Umschüler und habe das Werkzeug für die eigene Prüfung gebaut. Der Quellcode ist offen und steht unter MIT-Lizenz.

### Wird mein Antrag genehmigt, wenn nichts gefunden wird?

Das kann Dir das Werkzeug nicht sagen. Null Befunde heißen nur, dass es nichts gefunden hat. Über den Antrag entscheidet der Prüfungsausschuss.

### Geht das auch mit einer anderen Kammer als Leipzig?

Ja. Du wählst Deine Kammer vor der Prüfung selbst aus: eine von 17 IHKs oder „Andere Kammer“. Dann gelten nur deren Vorgaben, bei „Andere Kammer“ die Ausbildungsverordnung. Fristen und Checklisten sind bisher nur für Leipzig hinterlegt. Schau deshalb immer auch ins Merkblatt Deiner IHK.

### Und für andere Fachrichtungen?

Du kannst auch Anwendungsentwicklung, Daten- und Prozessanalyse oder Digitale Vernetzung auswählen. Der Stundenrahmen passt sich an. Erfahrungen damit, was Prüfer dort bemängeln, habe ich bisher nur für die Systemintegration.

### Wie fertig ist das?

Es ist eine Beta und hat Fehler. Rechne den Zeitplan vor der Abgabe noch einmal selbst nach. Wenn etwas nicht stimmt, freue ich mich über ein [Issue auf GitHub](https://github.com/arn0ld87/FiSi_GUI/issues/new/choose).
