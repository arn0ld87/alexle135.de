---
status: accepted
---

# Begehbares 3D-Haus mit vorberechnetem Licht

Unter `/haus/` gibt es die Website zusätzlich als begehbares Haus: Jeder Bereich ist ein Zimmer mit eigener Adresse. Die normale Website bleibt die Hauptsache. Jede Zimmerseite enthält ihre Inhalte als HTML, three.js und die 3D-Dateien lädt erst der Klick auf den Startknopf. Grundriss und Einrichtung sind erfunden.

Räume, Möbel und Objektmodelle entstehen nur beim Backen (`scripts/haus/`). Das Ergebnis ist je Raum eine gepackte Geometriedatei und eine Lichtkarte in `public/haus/`, die Liste steht in `src/haus/baked.json`. Zur Laufzeit rechnet der Browser kein Licht und keine Schatten. Deshalb läuft es auf dem Handy, und die CSP bleibt unverändert: kein WebAssembly, keine Worker, keine blob-Adressen.

Die Zimmer sind Flur, Werkstatt (Projekte), Serverraum (Homelab), Bibliothek (Blog), Wohnzimmer (Über mich) und Briefkasten (Kontakt). Der Browser lädt zuerst das gewählte Zimmer, die übrigen danach im Hintergrund. Er zeichnet nur Zimmer, die durch die offenen Türen zu sehen sind (`canSeeRoom` in `src/haus/plan.ts`).

Blogartikel stehen als Bücher im Regal (`src/haus/shelf.ts`), der neueste oben links, die Lesezeit bestimmt die Dicke. Texte zu Homelab und Person liegen in `src/lib/home/ueberMich.ts`, dieselbe Quelle wie `/ueber-mich/`. Der Serverraum nennt weder Hostnamen noch Adressen noch Anbieter. Das Formular am Briefkasten nutzt `/api/contact` mit Honeypot, Origin-Prüfung und Rate-Limit wie die Startseite.

Projekte kommen aus den Content Collections. Ein neues Projekt bekommt automatisch einen Platz in der Zone seiner Kategorie (`src/haus/slots.ts`). Ist die Zone voll, steht es auf dem Tisch, danach im Archivschrank. Das Feld `objekt` wählt ein Modell, ohne Angabe ist es eine Bildtafel mit dem Titelbild. `schild` setzt einen kurzen Hinweis wie „Eingestellt“.

## Considered Options

- **Echtzeitlicht mit Schatten und Nachbearbeitung**: abgelehnt. Auf Handys zu langsam, und weiches indirektes Licht fehlt trotzdem.
- **Fertige Modelle als glTF mit Draco oder Meshopt**: abgelehnt. Die Decoder brauchen WebAssembly und damit eine gelockerte CSP.
- **Physik-Engine für die Bewegung**: abgelehnt. Rechtecke auf dem Grundriss reichen.

## Consequences

- Wer Räume, Möbel, Lampen oder Objektmodelle ändert, muss neu backen: `pnpm haus:bake` (braucht eine Grafikkarte und `cwebp`; `--draft` für einen schnellen Entwurf). Neue Projekte und Artikel brauchen das nicht.
- Das 3D-Haus hat ein eigenes JavaScript-Budget (`hausRoute` in `bundlesize.config.json`).
- `PRODUCT.md` nimmt das Haus von der Regel „keine Bilder mit 3D-/Plastik-Look“ aus.
