---
title: 'Der Linux-Krimi als native App für Mac und iPhone'
metaDescription: 'Staffel 2 des Linux-Krimis als native SwiftUI-App: auf dem Mac in einer Alpine-Linux-VM, auf dem iPhone über den Emulator v86. Aufbau, Grenzen und der Weg zum eigenen Build.'
summary: 'Den Linux-Krimi gibt es jetzt auch ohne Browser. Auf dem Mac läuft der Fall in einer echten Alpine-VM ohne Netzwerkkarte, auf dem iPhone in einem Emulator, weil iOS keine Virtualisierung erlaubt. Der Code liegt offen auf GitHub.'
tags:
  - Linux
  - Lernspiel
  - Swift
  - SwiftUI
  - macOS
  - iOS
  - Projekt
heroImage: ../../assets/blog/linux-krimi-probelauf-mac.webp
heroImageAlt: 'Mac-App nach dem Probelauf: im Terminal die Befehle zum Sichern der Kaffeekasse, unten links zwei von zwei Belegen anerkannt'
publishedAt: 2026-12-07
updatedAt: 2026-12-28
draft: false
faq:
  - question: Kann ich die App fertig herunterladen?
    answer: Für Mac und Windows ja, die Pakete stehen auf der Projektseite zu Staffel 2. Fürs iPhone gibt es nur den Quellcode. Dafür brauchst du ein vollständiges Xcode und ein eigenes Apple-Konto zum Signieren.
  - question: Läuft das auch auf einem Intel-Mac?
    answer: Ja, dafür gibt es ein eigenes Paket. Beide Mac-Pakete brauchen macOS 15 oder neuer.
  - question: Greift das Spiel auf meine Dateien zu?
    answer: Nein. Die VM hat keine Netzwerkkarte und keine freigegebenen Mac-Verzeichnisse. Spielstand und Festplatte der VM liegen im Ordner der App unter Application Support.
---

Den [Linux-Krimi](/projekte/linux-krimi-staffel-2/) gibt es bisher im Browser. Ein Alpine Linux bootet im Tab, du ermittelst als Azubi bei der Rechenwerk Ostwind GmbH und sicherst Beweise mit echten Befehlen. Dafür braucht es einen Browser und zum Laden eine Verbindung.

Staffel 2 gibt es jetzt auch als native App, die komplett offline läuft. Der Code liegt hier:

**GitHub:** [github.com/arn0ld87/Linux-Krimi-Mac](https://github.com/arn0ld87/Linux-Krimi-Mac)

## Auf dem Mac: eine echte VM

Die Mac-Fassung ist SwiftUI, kein eingepackter Browser. Das Linux läuft über Apples `Virtualization`-Framework als Alpine 3.24 für ARM64 mit 1280 MB RAM und eigener Festplatte. Kernel und Startdateisystem stecken im App-Bundle.

Du arbeitest als Benutzer `azubi` in einer Bash. Pipes, Umleitungen, `grep`, `sudo`, Dateirechte, alles echt. Tab vervollständigt, die Pfeiltasten holen den Verlauf, Strg+C bricht ab.

Die VM hat keine Netzwerkkarte und keine freigegebenen Mac-Verzeichnisse. Was du darin mit `sudo` anstellst, bleibt in der VM.

Ab Folge 2 öffnet sich zusätzlich ein Linux-Desktop mit XTerm, Dateimanager und Bildbetrachter. Der hängt direkt als Ansicht in der App.

## Auf dem iPhone: Emulator statt VM

Hier wurde es unbequem. iOS erlaubt Apps keine Virtualisierung. Die Mac-Lösung fällt damit komplett weg.

Auf dem iPhone läuft deshalb ein x86-Alpine im Emulator [v86](https://github.com/copy/v86). Das ist derselbe Emulator, der auch die Browser-Fassung antreibt, als WebAssembly in einer unsichtbaren Web-Ansicht. Das Terminal davor ist nativ. Die Festplatte hat 32 MB.

Was auf dem iPhone fehlt: der Linux-Desktop der grafischen Folgen. Der bleibt dem Mac vorbehalten.

Dafür hat die iPhone-Fassung einen Einstieg bekommen, der zum Gerät passt. Beim ersten Start läuft ein kurzes Intro, das sich überspringen lässt. Der Serverraum ist als 3D-Szene die Zentrale: Du tippst ein Rack an und landest im Terminal, in den Akten oder beim Vorwurf. Dazu kommen Töne und Haptik, wenn ein Beleg anerkannt oder ein Fall gelöst ist. Beides lässt sich abschalten. Der Mac-Build aus demselben Branch zeigt Intro und Zentrale ebenfalls.

Auf meinem iPhone 16 Pro läuft das. Eine bekannte Macke gibt es im Querformat: Die Esc-Taste der Terminal-Leiste liegt unter der Dynamic Island.

## So läuft ein Fall

Der Probelauf zeigt das Prinzip. In `/srv/rechenwerk/uebung/` liegen die Kaffeekasse und ihre Sicherung. Nachts wurde ein Betrag geändert.

Die Regel für jeden Fall: erst Beweise sichern, dann reparieren. Wer vorher repariert, löscht den Beweis.

```bash
# 1. Metadaten sichern: Besitzer, Rechte, Datum
ls -l /srv/rechenwerk/uebung/ > ~/belege/kasse-meta.txt

# 2. Geänderte Zeile und Original festhalten
grep 2026-04-15 /srv/rechenwerk/uebung/kaffeekasse.csv >  ~/belege/kasse-zeilen.txt
grep 2026-04-15 /srv/rechenwerk/uebung/kaffeekasse.bak >> ~/belege/kasse-zeilen.txt

# 3. Erst jetzt wiederherstellen
cp /srv/rechenwerk/uebung/kaffeekasse.bak /srv/rechenwerk/uebung/kaffeekasse.csv
```

Ein Beleg ist die echte Ausgabe eines Befehls, umgeleitet in eine Datei unter `~/belege/`. Abgetippter Text zählt nicht. Die App prüft, ob der Befehl wirklich gelaufen ist.

Danach erhebst du den Vorwurf: ein Verdächtiger, dazu die Belege, die ihn tragen. Nach dem Probelauf folgen sieben Folgen, von einer fremden `sudo`-Regel über Lücken im Audit-Log bis zu Zeitstempeln, die nicht zusammenpassen.

## Selbst bauen

Fertige Pakete für Mac und Windows gibt es [auf der Projektseite](/projekte/linux-krimi-staffel-2/#als-app-laden). Wenn du selbst bauen willst, brauchst du Swift 6, ein vollständiges Xcode, Python 3.11 oder neuer, Go und `7zz`. Die Command Line Tools allein reichen nicht, weil das Terminal auf [SwiftTerm](https://github.com/migueldeicaza/SwiftTerm) aufbaut und dessen Metal-Shader den Compiler aus Xcode brauchen.

```bash
git clone https://github.com/arn0ld87/Linux-Krimi-Mac.git
cd Linux-Krimi-Mac

./build.sh              # Release-Build nach dist/
./build.sh --install    # zusätzlich nach ~/Applications
```

Der erste Build lädt die Alpine-Archive herunter. Sie sind per SHA-256 fixiert. Das Bundle wird ad hoc signiert.

Am 9. Dezember habe ich das mit einem frischen Clone nachgebaut, und `main` ist dabei gescheitert. Der Swift-Teil kompiliert, danach bricht der Bau des Linux-Gasts mit `HTTP Error 404` ab. `main` schreibt 163 Alpine-Pakete mit Versionsnummer fest, und acht davon hat der Spiegel seit dem 19. November durch neuere ersetzt, darunter `glib`, `gnutls` und `libxml2`. Mir fiel das nicht auf, weil ich selbst seit Tagen aus dem iPhone-Branch baue.

Der Branch `feature/iphone-port` hat eine Paketliste vom 7. Dezember, dort sind alle 163 Pakete erreichbar. Bis `main` nachgezogen ist, baust du auch die Mac-App von dort:

```bash
git switch feature/iphone-port
./build.sh
```

Heraus kommt `dist/NACHTDIFF.app` mit 214 MB. So heißt die App inzwischen im Fenstertitel. Den Probelauf von oben habe ich in genau diesem Build durchgespielt, das Titelbild zeigt das Ergebnis.

Die iPhone-Fassung liegt im selben Branch und ist noch nicht in `main`:

```bash
./build-ios.sh --run       # Simulator: bauen, installieren, starten
./build-ios.sh --device    # arm64 für echte Geräte, unsigniert
```

Das Geräte-Bundle bleibt unsigniert. Zertifikat und Provisioning gehören zu deinem eigenen Apple-Konto. Mit einem kostenlosen Konto läuft das Profil nach sieben Tagen ab.

## Stand

Die Logik ohne Oberfläche hat 45 Tests, alle grün, auch im frischen Clone. Nicht geprüft ist bisher VoiceOver. Die Rollen für Bedienungshilfen sind gesetzt, vorgelesen hat es sich noch niemand.

Wer nichts bauen will, [lädt die fertige App](/projekte/linux-krimi-staffel-2/#als-app-laden) oder spielt im Browser: [Staffel 2 starten](/projekte/terminal-missionen/app/staffel-2/). Worum es in den Fällen geht, steht im [Artikel zu NACHTDIFF](/blog/nachtdiff-linux-krimi-app/).
