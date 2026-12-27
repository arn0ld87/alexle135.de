# CodeHack

C# lernen als Spiel, direkt im Browser. Der Code der Spielenden wird mit Roslyn auf WebAssembly
kompiliert und geprüft, ohne Server und ohne Konto.

45 Aufgaben in 9 Tracks, 8 Bosse, 14 wechselnde Tagesaufgaben und ein Shop für Farben und Töne. Nach dem
ersten Laden läuft alles auch ohne Internet. Entscheidungen und Lehrplan stehen in [docs/PLAN.md](docs/PLAN.md).

## Start

Voraussetzungen: Node 26, .NET SDK 10.0.4xx und einmalig der Workload `wasm-tools`:

```bash
sudo dotnet workload install wasm-tools
```

Danach:

```bash
npm ci
npm run build:runner   # C#-Teil, nur nach Änderungen in runner/ nötig
npm run dev            # Entwicklung
```

| Befehl | Zweck |
|---|---|
| `npm run check` | Typprüfung für TypeScript und Svelte |
| `npm test` | Spielregeln, Spielstand, Schema der Aufgaben |
| `npm run build` | Typprüfung und fertige Fassung in `dist/` |
| `npm run serve` | liefert `dist/` mit der strengen CSP auf Port 4173 |
| `npm run test:e2e` | Spielablauf und alle Musterlösungen in Chromium und WebKit, braucht vorher `npm run build` |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `content/` | Aufgaben als Daten, getrennt vom Code |
| `src/content/` | Schema und Laden der Aufgaben beim Bauen |
| `src/rules/` | Spielregeln als reine Funktionen: XP, Level, Serie, Freischalten, Tagesaufgabe, Shop, Fehlererklärungen |
| `src/save/` | Spielstand mit Version, Migration und Prüfung beim Import |
| `src/runner/` | Web Worker, der C# startet und nach dem Zeitlimit ersetzt |
| `src/app/` | Svelte-Oberfläche |
| `runner/` | C#: Kompilieren, Schleifenwächter, Tests ausführen |
| `tests/` | Vitest (`unit`) und Playwright (`e2e`) |

`prototype.html` misst Ladezeit und Tempo ([docs/PROTOTYP.md](docs/PROTOTYP.md)). Die Tests erreichen
darüber den C#-Teil direkt.

## Eine Aufgabe ergänzen

1. Lege einen Ordner an: `content/<Track>/<Reihenfolge>-<id>/`, zum Beispiel
   `content/2-entscheidungen/08-zugang-erlaubt/`. Der Teil nach dem ersten Bindestrich ist die ID im
   Spielstand und darf sich später nicht mehr ändern. Bosse heißen `boss-<id>`.
2. Schreib diese Dateien:

   | Datei | Inhalt |
   |---|---|
   | `task.yaml` | Texte, Tipps und Tests |
   | `start.cs` | Code, mit dem man beginnt |
   | `solution.cs` | Musterlösung, muss alle Tests bestehen |
   | `wrong-<grund>.cs` | mindestens eine falsche Lösung, muss kompilieren und durchfallen |

3. Prüfe sie:

   ```bash
   npm test && npm run build && npm run test:e2e -- content
   ```

Am schnellsten geht es mit einer Kopie von `content/1-bootcamp/05-wer-ist-da/`. Das Schema steht in
[src/content/schema.ts](src/content/schema.ts). Der Build bricht mit Datei und Grund ab, wenn etwas fehlt.

### Tagesaufgaben

Sie liegen in `content/daily/<Reihenfolge>-<id>/` und haben dieselben Dateien. Statt `number` und `lesson` steht
dort `needs` mit der ID des Tracks, der das nötige Wissen vermittelt. Welche Aufgabe dran ist, folgt allein aus
dem Datum. Eine zusätzliche Aufgabe verschiebt deshalb die Reihenfolge für alle.

### Testarten

| Feld | Wirkung |
|---|---|
| `stdin` | Text, den das Programm mit `Console.ReadLine` liest |
| `given` | tauscht den Startwert einer Variable aus, zum Beispiel `{ ports: '48' }` |
| `probe` | C#-Anweisungen, die Methoden oder Klassen der Lösung aufrufen |
| `requiredSyntax` | verlangt ein Sprachmittel (Name aus Roslyns `SyntaxKind`, Auswahl mit `A\|B`) |

Versteckte Tests (`hidden: true`) verhindern eingetippte Ergebnisse. Sie brauchen eine `note`, die beim
Durchfallen erklärt, worauf es ankommt, ohne die Werte zu verraten.

## Ausliefern

Das Spiel läuft unter [codehack.alex-schneider.dev](https://codehack.alex-schneider.dev). Es liegt im Repo der
Homepage: `scripts/build-codehack.sh` (im Wurzelordner) baut es nach `public/codehack/`, das Homepage-Image
liefert es aus, und `docker-compose.prod.yml` setzt die Kopfzeilen. Jeder Merge nach `main` geht live.

`dist/` ist eine statische Seite. Der Server muss HTTPS sprechen, sonst speichert der Browser nichts für die
Offline-Fassung. Er braucht außerdem die Kopfzeilen aus [scripts/serve.ts](scripts/serve.ts): die CSP, `no-cache`
für `sw.js` und `index.html`, und die vorkomprimierten `.br`-Dateien in `_framework/`. `prototype.html` ist nur
für Tests und kann wegbleiben. Kommt eine neue Version heraus, fragt das Spiel vor dem Neuladen.

## Spielstand ändern

Ändert sich das Schema in `src/save/schema.ts`, erhöhe `currentVersion` und trag in `src/save/storage.ts`
eine Migration ein. Sonst gelten alte Spielstände als ungültig.

## Schriften

Archivo und Geist Mono stehen unter der SIL Open Font License, die Texte liegen in `src/app/fonts/`.
