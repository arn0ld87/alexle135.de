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
meinTeil: 'Ich habe Prüfskripte und Oberfläche gebaut, die Formalien der IHK zu Leipzig als Regeln hinterlegt und die Amortisationsrechnung ein zweites Mal in Rattle geschrieben, mit maschinell geprüftem Beweis.'
heroImage: ../../assets/blog/fisi-gui-pruefen.webp
heroImageAlt: 'FiSi GUI als Mac-App, Phase „Prüfen“: links die Phasen, in der Mitte die Werkzeuge getrennt nach „Ohne KI“ und „Mit Claude“'
publishedAt: 2026-12-24
status: in-progress
demoUrl: https://fisi.alex-schneider.dev/
repoUrl: https://github.com/arn0ld87/FiSi_GUI
objekt: pruefplatz
---

## Was das ist

FiSi GUI geht mit Dir vom Projektantrag bis zum Fachgespräch und prüft unterwegs. Schreiben musst Du selbst. Die [Web-Beta](https://fisi.alex-schneider.dev/) läuft im Browser, ohne Installation.

## Ohne KI

Das ist der Normalfall: kein API-Key, kein Konto, und die Unterlagen bleiben auf Deinem Gerät. Im Antrag rechnet das Werkzeug die Stunden nach und meldet, was fehlt. In der Doku findet es vergessene Platzhalter, Abbildungen, die im Text nie vorkommen, und Behauptungen ohne Beleg. Dazu kommen Rechner für Projektkosten, Nutzwert, Amortisation, TCO und Strom.

## Mit KI

Eine KI lässt sich dazuschalten. Sie liest den Text, stellt Rückfragen und spielt im Fachgespräch den Prüfer. Im Browser trägst Du dafür Deinen eigenen Endpunkt mit API-Key ein, auf dem eigenen Rechner läuft es über die Claude CLI mit Deinem Login. Die gewählte Datei und die Projektakte gehen dann an diesen Anbieter.

## Die Amortisation mit Beweis

Die Amortisationsrechnung liegt ein zweites Mal im Repo, geschrieben in [Rattle](https://github.com/anthropics/rattle) und mit maschinell geprüftem Beweis. Die CI lässt beide Fassungen bei jeder Änderung mit 50.000 Zufallsfällen gegeneinander antreten.

## Stand und Grenzen

Das Werkzeug ist eine Beta und hat Fehler. Null Befunde heißen nur, dass es nichts gefunden hat. Die Formalien sind auf die IHK zu Leipzig ausgelegt, für andere Kammern prüft es nach der Ausbildungsverordnung. Es ist mein eigenes Projekt unter MIT-Lizenz und kein Angebot der IHK.

Wie gut das in einem Testlauf mit neun eingebauten Fehlern geklappt hat, steht im [Blogartikel zu FiSi GUI](/blog/fisi-gui-ihk-abschlussprojekt/).
