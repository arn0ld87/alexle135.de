# Design System: Systemwerk

Stand 2026-12-15.

Systemwerk ist die Gestaltungssprache von alex-schneider.dev: dunkel und technisch, flach, mit Linien statt Schatten und einem einzigen Akzent, einem kühlen Eisblau. Es gibt eine Palette. Diese Doku beschreibt den Stand im Code. Die Werte leben in den Stylesheets; ein Test (`src/tests/design-doc.test.ts`) hält die Token-Tabelle unten deckungsgleich mit `src/styles/systemwerk.css` und schlägt fehl, sobald ein Wert abweicht oder ein Token in einer der beiden Quellen fehlt. Die lebende Referenz mit allen Farbfeldern, Primitiven und Komponenten ist die Seite `/design-system/`.

## Prinzipien

- Eckig: Alle Radius-Tokens sind 0, Karten, Felder und Buttons der Unterseiten haben keine Rundung. Marker sind Quadrate. Rund sind nur funktionale Formen wie die Ladeanzeige und der runde Avatar. Ausnahme ist die Startseite: Bedienelemente und Bildflächen tragen dort die kleinen Radien `--radius-ctrl` (3 px) und `--radius-media` (4 px).
- Flach: keine Schatten, keine Glasflächen, keine Verläufe. Tiefe entsteht durch Linien (1 px) und Flächenwechsel.
- Linien statt Rahmenflächen: Trennung läuft über Haarlinien in `--line`, nicht über Schatten oder Hintergrundtöne.
- Sparsamer Akzent: Eisblau (`--accent`) steht nur für Aktion, Link und Fokus. Die Regeln stehen unter „Akzentregel“.
- Eine Palette: dunkel auf `:root`. Die Token-Namen stammen aus der früheren hellen Palette und bleiben, damit Unterseiten und Komponenten ohne Änderung mitziehen.
- Ohne Client-JavaScript lesbar: Astro rendert serverseitig, React-Islands hydratisieren nur bei echter Interaktivität (`client:visible`).
- Tokens statt Literale: Komponenten lesen Farben ausschließlich über `var(--token)` oder `color-mix()` darauf, nie als Hexwert.

## Tokens

Alle Farbwerte stehen in `src/styles/systemwerk.css` auf `:root`. Im Druck setzt ein eingerückter Block eine helle Palette auf weißem Grund (nicht Teil dieser Tabelle).

| Token              | Wert      | Einsatz                                                        |
| ------------------ | --------- | -------------------------------------------------------------- |
| `--paper`          | `#08090a` | Seitenfläche                                                   |
| `--ink`            | `#eceeef` | Text und Überschriften                                         |
| `--muted`          | `#a9b0b6` | Nebentext, Meta-Zeilen                                         |
| `--line`           | `#2a2e32` | Haarlinien und Rahmen                                          |
| `--accent`         | `#b9dcee` | Aktion, Link-Unterstrich, Fokusring, gefüllter Button          |
| `--panel`          | `#121416` | Panel-Fläche (Stahl)                                           |
| `--panel-text`     | `#eceeef` | Text auf dem Panel                                             |
| `--accent-strong`  | `#d9eef8` | Hover-Fläche des Primärbuttons, farbiger kleiner Text          |
| `--accent-press`   | `#8fbdd4` | gedrückter Zustand des Primärbuttons                           |
| `--marker-on-ink`  | `#4a7d96` | Marker auf einer Fläche in `--ink`                             |
| `--panel-accent`   | `#b9dcee` | Akzent auf dem Panel                                           |
| `--panel-muted`    | `#a9b0b6` | Nebentext auf dem Panel                                        |
| `--panel-edge`     | `#626b75` | Rahmen des Panels und der Eingabefelder auf dem Panel          |
| `--panel-rule`     | `#2a2e32` | Trennlinien auf dem Panel                                      |
| `--danger`         | `#ff9d8f` | Fehlerzustand von Feldern                                      |
| `--selection-bg`   | `#b9dcee` | Hintergrund der Textauswahl                                    |
| `--selection-text` | `#08090a` | Text der Textauswahl                                           |

Die Terminal-Insel ist eine eigene, noch dunklere Fläche außerhalb des Panels (Linux-Krimi-Abschnitt, Terminal-Missionen). Ihre vier Tokens stehen im zweiten `:root`-Block des Stylesheets:

- `--terminal-bg`: `#14181a`, Hintergrund
- `--terminal-fg`: `#e7e4da`, Text (Kontrast 14,05:1)
- `--terminal-fg-muted`: `#8b968e`, Nebentext (Kontrast 5,83:1)
- `--terminal-accent`: `#4ade80`, Akzent (Kontrast 10,25:1)

## Akzentregel

Eisblau ist knapp, weil es nur Handlung anzeigt. Welcher Ton wo gilt:

- `--accent`: Aktion, Link, Fokus. Unterstreichung von Links (1 px, bei Hover 2 px), Fokusring (2 px), aktiver Balken (2 px), gefüllter Primärbutton mit Schrift in `--paper`. Hover-Farbe großer Zeilentitel. Nie Schmuck: keine Verläufe, keine Kicker, keine Deko-Icons.
- `--accent-strong`: Hover-Fläche des Primärbuttons und kleiner Text, der farbig sein muss.
- Links im Fließtext stehen in `--ink` mit Akzent-Unterstrich, nicht in Akzentfarbe.
- Auf dem Panel gelten `--panel-text`, `--panel-muted`, `--panel-accent`, `--panel-edge` und `--panel-rule`.
- Der Primärbutton hat die Fläche `--accent`, den Text `--paper` und kein Marker-Quadrat.

Gemessene Kontraste (WCAG 2.x, ungerundet geprüft in `src/tests/contrast.test.ts`):

| Paar                                    | Schwelle | Kontrast |
| --------------------------------------- | -------- | -------- |
| `--ink` auf `--paper`                   | 4,5:1    | 17,12:1  |
| `--muted` auf `--paper`                 | 4,5:1    | 9,08:1   |
| `--accent-strong` auf `--paper`         | 4,5:1    | 16,64:1  |
| `--accent` auf `--paper`                | 3:1      | 13,79:1  |
| `--paper` auf `--accent-strong`         | 4,5:1    | 16,64:1  |
| `--paper` auf `--accent-press`          | 4,5:1    | 9,87:1   |
| `--marker-on-ink` auf `--ink`           | 3:1      | 3,87:1   |
| `--panel-text` auf `--panel`            | 4,5:1    | 15,86:1  |
| `--panel-muted` auf `--panel`           | 4,5:1    | 8,42:1   |
| `--panel-accent` auf `--panel`          | 4,5:1    | 12,78:1  |
| `--panel-edge` auf `--panel`            | 3:1      | 3,41:1   |
| `--danger` auf `--paper`                | 4,5:1    | 9,94:1   |
| `--selection-text` auf `--selection-bg` | 4,5:1    | 13,79:1  |

Ausgenommen sind die reinen Trennlinien `--line` auf `--paper` und `--panel-rule` auf `--panel`; sie tragen keine Information.

Syntaxfarben der Codeblöcke: Shiki läuft mit dem Theme `css-variables`; die Variablen `--astro-code-*` stehen in `src/styles/systemwerk.css` und zeigen auf Panel-Tokens. Es gibt keine eigenen Farbwerte, nur Panel-Tokens und eine Mischung zweier Panel-Tokens (Strings und Konstanten: 60 % `--panel-text`, 40 % `--panel-accent`). Zuordnung: Grundfarbe, Funktionen und Satzzeichen `--panel-text`, Schlüsselwörter und Links `--panel-accent`, Kommentare (zusätzlich kursiv) und Parameter `--panel-muted`. Jeder Ton erreicht 4,5:1 auf `--panel`, geprüft in `src/tests/contrast.test.ts`. Inline-Code im Fließtext steht ohne Backticks in Mono auf einer leicht getönten `--ink`-Fläche, ohne Radius.

## Typografie

Zwei Schriften für die Seite, alle selbst gehostet, keine externen Quellen:

- Archivo: Titel, Fließtext und Oberfläche (`public/fonts/Archivo-Variable.woff2`, eine variable Datei mit den Achsen Gewicht 100 bis 900 und Breite 62 bis 125 %). Lizenz: SIL Open Font License 1.1, Text in `public/fonts/LICENSE-Archivo.txt`. Das Layout lädt die Datei per Preload; der `@font-face`-Block steht in `src/styles/v2-theme.css`.
- Geist Mono: nur für echten Code, Befehle und Pfade (`public/fonts/GeistMono-Variable.woff2`, Lizenz in `public/fonts/LICENSE-Geist.txt`).

Für die OG-Bilder liegt eine statische Instanz vor (`public/fonts/og/ArchivoOG-Wide.ttf`, Breite 115, Stärke 560), weil der Renderer weder WOFF2 noch variable Achsen liest. Sie fällt unter dieselbe Lizenz (`public/fonts/LICENSE-Archivo.txt`).

Fließtext und Bedienelemente setzen 400 und 700, Titel setzen 500 in der Breite 118 %. Seiten setzen Überschriften ausschließlich mit den Display-Klassen; Größe, Zeilenhöhe und Tracking gehören zusammen und werden nicht lokal überschrieben.

| Klasse            | Schrift                 | Größe (fließend)                       | Zeilenhöhe | Tracking | Einsatz                         |
| ----------------- | ----------------------- | -------------------------------------- | ---------- | -------- | ------------------------------- |
| `ds-display-hero` | Archivo 500, Breite 118 % | 40 bis 88 px, ab 1024 px 64 bis 104 px | 1          | -0,03em  | Hero (einmal)                   |
| `ds-display-xl`   | Archivo 500, Breite 118 % | 40 bis 64 px                           | 1,05       | -0,025em | Seiten-H1                       |
| `ds-display-l`    | Archivo 500, Breite 118 % | 32 bis 48 px                           | 1,1        | -0,02em  | Section-H2, CTA-Abschluss       |
| `ds-display-m`    | Archivo 500, Breite 118 % | 24 bis 32 px                           | 1,2        | -0,015em | Unterabschnitte, Featured-Titel |
| `ds-display-s`    | Archivo 500             | 19 bis 24 px                           | 1,25       | -0,01em  | Karten- und Listentitel         |

- `ds-outline` setzt ein einzelnes Wort als Umriss. Genau eines je Seite, nur in H1 oder H2; es bleibt echter Text und fällt ohne Unterstützung für `-webkit-text-stroke` auf `--accent` zurück.
- Fließtext: Archivo 17 px (`--ds-text-body`), Zeilenhöhe 1,55. Kleiner Text: 15 px (`--ds-text-sm`). Metazeilen und Beschriftungen setzen Archivo in normaler Schreibweise (`ds-fact`, `ds-label`); gesperrte Mono-Versalien gibt es auf öffentlichen Seiten nicht mehr. Unter 12 px steht nirgends sichtbarer Text.
- Die Größen der Display-Klassen liegen als `--text-display-hero` bis `--text-display-s` im Stylesheet.

## Layout

- Shell: `--shell-max` 1240 px, `--shell-narrow` 760 px für schmale Textspalten, `--shell-pad` fließend zwischen 20 und 44 px. Die Klasse `ds-shell` setzt Breite und seitlichen Innenabstand.
- Lange Artikel (Blog und Projekte): Text, Bilder, Tabellen und Code beginnen an der Kante der Überschrift. Nur der Fließtext ist auf `--measure` (37em, gemessen im Mittel rund 75 Zeichen) begrenzt, alles andere nutzt die Inhaltsspalte (`v2-article`, `v2-prose--article`). Ab 1280 px und vier H2 steht rechts ein mitlaufendes Inhaltsverzeichnis (`src/components/TableOfContents.astro`) in eigener Spalte.
- Abstandsraster: 4 px. `--space-1` (4 px) bis `--space-12` (128 px) in den Stufen 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 104, 128 px.
- `--section-gap`: fließend 48 bis 64 px zwischen Abschnitten.
- Linienstärke: `--border-hair` 1 px, `--border-thick` 1,5 px.
- Radien: `--ds-radius-*` und die Tailwind-Schlüssel `--radius-*` sind alle 0. Startseite und Unterseiten nutzen `--radius-ctrl` (3 px) und `--radius-media` (4 px) für Bedienelemente und Bilder.
- `--page-pad`: seitlicher Rand der randlosen Abschnitte der Startseite (fließend 20 bis 80 px).

## Primitive und Komponenten

Alle Primitive sind in `src/styles/systemwerk.css` definiert und lesen nur Tokens.

- `ds-pagehead`: Seitenkopf mit großer H1 (Archivo), kurzem Vorspann und optionaler Randnotiz, ohne Kicker und ohne Trennlinie. Dazu die Teile `ds-pagehead__title`, `ds-pagehead__lead` und `ds-pagehead__aside`. Mit `ds-pagehead--pic` liegt ein Bild (`ds-pagehead__pic`) rechts hinter dem Text und blendet nach links aus, unter 768 px steht es oben und blendet nach unten aus. Bild nur auf `/projekte/`, `/blog/` und 404; Bilder liegen als `…-1000.webp` und `…-2000.webp` unter `public/media/pages/`. Die Komponente ist `src/components/site/PageIntro.astro`.
- `ds-work`: Projektreihe mit großem Screenshot und Text daneben, abwechselnd breit, ohne Kartenrahmen (`ds-works` als Liste). Das Bild trägt nur eine 1-px-Kontur in `--line` (`outline` mit negativem Versatz, keine Layoutverschiebung), weil dunkle Screenshots sonst keine Kante haben; dasselbe gilt für die Bildbühne in `RowList.astro`.
- `ds-post`: Zeile der ruhigen Liste (Datum, Titel, eine Zeile Zusammenfassung; `ds-posts` als Liste, `ds-post--wide` für Titel links und Text rechts).
- `ds-row`: Listenzeile mit 1 px Linie oben, die letzte auch unten, Innenabstand 24 px, ohne Bewegung.
- `ds-card`: Abschnitt mit 1 px Linie oben und 24 px Innenabstand, ohne Rahmen und ohne Schatten.
- `ds-panel`: dunkles Panel (zusammen mit `data-surface="panel"`). Erlaubt sind nur Trailer, Code-Blöcke und diese Referenzseite. Links darauf sind unterstrichen in `--panel-accent`.
- `ds-fact` und `ds-fact--ink`: Metazeile in Archivo 15 px, normale Schreibweise, in `--muted` bzw. `--ink`.
- `ds-label`: Feldbeschriftung in Archivo, normale Schreibweise.
- `ds-textlink`: Link in Tinte mit Eisblau als Unterstrich; Hover nur bei `(hover: hover) and (pointer: fine)`.
- `ds-kicker` und `ds-meta`: gesperrte Mono-Versalien. Nur noch in der Spieloberfläche der Missions-Apps; öffentliche Seiten nutzen sie nicht.
- `ds-note`: Hinweisfläche mit linker Linie (2 px `--accent`), 4 % Tinte auf der Seitenfläche, ohne Schatten.
- `ds-outline`: siehe Typografie.
- Buttons `axb`: Varianten über `data-variant` (`primary`, `secondary`, `ghost`, `terminal`, `danger`), Größen über `data-size` (`sm`, `lg`). Hover wirkt nur bei `(hover: hover)`. Keine Ad-hoc-Buttons bauen.
- Felder `axfield`, `axinput`, `axsel`, `axcheck`, `axswitch`: Beschriftung über `axfield`, Hinweis- und Fehlertext in `axfield-hint`, Fehlerzustand in `--danger`.
- Weitere Bausteine des Bestands: `axcard`, `axtag`, `axcallout`, `axtab` und `axtabs`, `axav`, `axbadge`, `axib`.

## Bewegung

- Dauern: `--dur-instant` 90 ms, `--dur-fast` 150 ms, `--dur-base` 240 ms, `--dur-slow` 420 ms, `--dur-reveal` 720 ms. Für die Startseite dazu `--dur-wake` 1100 ms (Hero-Bild), `--dur-rise` 520 ms (Hero-Text) und `--dur-swap` 200 ms (Bildwechsel der Linklisten).
- Kurven: `--ease-out` (`cubic-bezier(0.22, 1, 0.36, 1)`), `--ease-inout` (`cubic-bezier(0.65, 0, 0.35, 1)`), `--ease-entry` (`cubic-bezier(0.16, 1, 0.3, 1)`).
- Auf der Startseite bewegen sich nur `transform` und `opacity`; allein der Bildwechsel der Linklisten blendet zusätzlich einen kurzen Weichzeichner (2 px) ein und aus. Hover-Effekte gelten nur bei `(hover: hover) and (pointer: fine)` und überblenden keine Farben.
- Reduzierte Bewegung (`prefers-reduced-motion: reduce`): alle `--dur-*` sind 0 ms, es gibt kein weiches Scrollen, die Zeilenverschiebung der Listen entfällt und das Hero erscheint ohne Einblenden.

## Bildmarke

- Schriftzug: „Alex-Schneider.dev“ als Inline-SVG in `src/components/v2/Wordmark.astro`, gezeichnet aus Archivo (breit und kräftig, „.dev“ leichter). Die Buchstaben erben die Textfarbe (`currentColor`), der Bindestrich liest `--accent`. Er steht in der Kopfzeile und ist vor Hilfstechnik verborgen; der Link darum trägt den Namen im `aria-label`. Feste Dateien: `public/brand/as-logo-domain.svg` (heller Grund), `as-logo-domain-on-dark.svg`, `as-logo-name-mono.svg` und `as-logo-name-on-black.svg`.
- Symbol: ein Bogen mit orangem Keil. Quelle ist `public/brand/as-mark.svg` (auf dunkler Fläche), dazu einfarbig `as-mark-mono.svg`. Es steht dort, wo der Schriftzug zu klein würde: Favicon, App-Icons und Vorschaubilder. Die Form wird nicht nachgezeichnet oder verändert.
- Farben des Symbols: Keil `#ef622e`, Bogen `#eceeef` auf dunklem und `#273034` auf hellem Grund. Das Orange gehört nur zum Logo; der Akzent der Seite bleibt Eisblau.

## OG-Bilder

Die Bilder für geteilte Links (`og:image`, `twitter:image`) entstehen serverseitig in `src/lib/og.ts` und folgen der dunklen Palette der Seite. Die Karten für Beiträge und Projekte haben keinen Verlauf, keinen Glow und keinen Filter; nur im Standard-Banner läuft das Foto links in den Grund aus.

- Maße und Farben: 1200 × 630 px, Rand 72 px, Grund `#07090b`, Text `#eef1f3`, Nebentext `#a9b0b6`, Linie `#2a2e32`, Logo `#eceeef` und `#ef622e`. Der Renderer führt sie als Konstanten, weil er keine CSS-Variablen liest; bei einer Änderung der Seitenpalette ziehen sie von Hand nach.
- Schriften: Archivo (Instanz `ArchivoOG-Wide.ttf`) für Titel, Art und Meta, Geist Mono (`GeistMono-Regular.ttf`) nur für die Domain. Beide liegen unter `public/fonts/og/`. Fehlen sie, rendert er mit Systemschriften und schreibt eine Warnung; in einem Container ohne Systemschriften bliebe der Text dann leer.
- Kopf: oben links das Symbol (64 px breit), daneben klein die Art „Blog“ oder „Projekt“.
- Titel: Größenleiter 80 px bis zu zwei Zeilen, 72 px bei drei Zeilen, sonst 64 px; höchstens drei Zeilen. Ein längerer Titel endet an einer Wortgrenze mit „…“. Ein leerer Titel zeigt „alex-schneider.dev“.
- Fußzeile: links „alex-schneider.dev“, rechts die Meta-Zeile, darüber eine Linie. Blog: Datum und Lesezeit als „TT.MM.JJJJ · n MIN.“. Projekt: die ersten drei Einträge des Stacks, getrennt durch „ / “. Fehlt eine Angabe, fehlt sie im Bild.
- Inhalt: Ein OG-Bild zeigt nur, was im Eintrag steht, und die festen Bezeichner der Seite; keine Kennzahlen, Auszeichnungen oder Zustände. Die Abbildung von Eintrag auf Art und Meta steht in `src/lib/ogMeta.ts`.
- Standard-Banner: `public/media/alexle135-og-banner.png` (1200 × 630 px) entsteht mit `renderOgBannerPng(photo)`: links Symbol, Name und „Server, Agenten und ein Krimi“, rechts das Hero-Foto, übergeben als data-URI (JPEG oder PNG). Auf dem Gegenstand im Foto steht kein Text. Der Pfad bleibt stabil, weil er in Social-Caches steht; bei Änderungen am Renderer wird die Datei neu erzeugt und überschrieben.
- Cache und Version: Die OG-Routen sind ein Jahr als `immutable` gecacht. Deshalb trägt jede Bild-Adresse der dynamischen Bilder und des Standard-Banners den Parameter `v` mit dem Wert aus `src/lib/ogVersion.ts`. Bei jeder sichtbaren Änderung am Renderer oder am Banner wird dieser Wert erhöht; ein eigenes Bild, das eine Seite übergibt, bleibt unversioniert.

## Bilder

Bildquellen liegen genau einmal unter `src/assets/`: Blogbilder in `blog/`, Projektbilder in `projects/` und das Porträt in `portrait/`. Die Collections nennen im Frontmatter relative Pfade wie `heroImage: ../../assets/blog/bild.webp`; das Schema prüft mit `image()`, ob die Datei vorhanden ist. Ein fehlendes Bild bricht den Build ab.

Die Ausgabe verwendet `Picture` aus `astro:assets` mit AVIF und WebP, `fallbackFormat="webp"`, `sizes` sowie festen `width`- und `height`-Attributen. Die Varianten entstehen im Build unter `/_astro/`. Transformationen stehen ausschließlich auf vorab gebauten Seiten. Die serverseitig gerenderte Startseite erzeugt keine Varianten: ihr Hero und das Porträt liegen als fertig kodierte WebP-Breiten unter `public/media/hero/` (960, 1600, 2400 px) und `public/media/portrait/` (480, 800 px) und kommen über `srcset`; Projektbilder und Figuren nutzen die Originaldatei aus `src/assets/` über `.src`. Das Hero-Bild ist das LCP-Element und lädt mit `fetchpriority="high"`, alle anderen Bilder der Startseite verzögert.

| Einsatz                                | Breiten           |
| -------------------------------------- | ----------------- |
| Hero auf Blog- und Projektdetailseiten | 640, 960, 1440 px |
| Karten in der Projektliste             | 480, 800 px       |
| Porträt auf Über mich                  | 480, 720, 1080 px |

Breiten oberhalb der Quellbreite werden nicht erzeugt. Hero-Bilder laden mit `loading="eager"` und `fetchpriority="high"`; Kartenbilder laden verzögert. Der Alternativtext beschreibt den Inhalt des Bildes.

In `public/` bleiben Dateien mit festen Adressen: Favicons, `public/brand/`, OG-Banner, README-Logo, Videos und Bildsätze im rohen HTML eines Beitrags. Diese Dateien werden unverändert ausgeliefert.

Ein neues Bild hinzufügen:

1. Die Quelle unter `src/assets/blog/` oder `src/assets/projects/` ablegen; keine vorab erzeugten Größen- oder Formatdubletten hinzufügen.
2. `pnpm new:blog` oder `pnpm new:projekt` ausführen und den Dateinamen angeben. Das Werkzeug schreibt den relativen Frontmatter-Pfad nur für vorhandene Dateien; anschließend den passenden Alternativtext ergänzen.
3. `pnpm build` ausführen und die Ausgabe der Seite prüfen. Der Build erzeugt die benötigten Varianten automatisch.

### Gewicht der Bilder

`pnpm check:bundle` prüft nach dem JS-Budget drei Bildbudgets aus `bundlesize.config.json` (`budgets.images`): die größte Rasterdatei unter `dist/client` (`maxRasterFileKb`), die Summe der Rasterdateien unter `dist/client/_astro/` (`astroRasterTotalKb`) und das Bildgewicht der Startseite (`homeRasterKb`; gezählt werden alle Adressen aus `src` und `srcset`, auch die nicht geladenen Breiten). Für die Startseite startet das Skript den gebauten Server und misst am ausgelieferten HTML. Eine Überschreitung beendet es mit Exit 1 und einer Zeile `FEHLER:`. SVG und Videos zählen nicht. Die beiden abgeleiteten Werte sind der Ist-Stand plus 15 %, aufgerundet; sie werden nur bewusst und mit Begründung angehoben.

Die Höhe des Budgets für die größte Rasterdatei erklärt sich aus den Vorschausätzen unter `public/media/*_preview.*` und `public/media/threads/`: Sie sind möglicherweise außerhalb des Repos verlinkt und bleiben deshalb liegen (Entscheidung zur Klasse B, Option c). Die größte von ihnen, `media/ansible_preview.png` mit rund 903 KB, steht als benannte Ausnahme im `$comment` der Konfiguration; ohne sie läge `maxRasterFileKb` bei 754 KB. Das Budget gilt trotzdem für alle Rasterdateien, auch für die der Klasse B; das Skript nimmt keine Datei von der Prüfung aus.

## Barrierefreiheit

- Kontrast: Die Paare im Abschnitt „Akzentregel“ werden in `src/tests/contrast.test.ts` geprüft; ein End-to-End-Lauf (`e2e/06-kontrast.spec.ts`) prüft Kontraste auf allen Seitentypen im Browser, darunter `/design-system/`.
- Fokus: ein Fokusring von 2 px in `--accent` mit Abstand; Listenzeilen und Karten zeigen ihren Hover-Effekt auch bei Fokus innerhalb (`:focus-within`).
- Keine Information allein per Hover; Hover-Effekte gelten nur bei `(hover: hover) and (pointer: fine)`. Alle Touch-Ziele in Kopf- und Fußzeile sind mindestens 44 px hoch.
- Mindestschrift: sichtbarer Text mindestens 12 px.
- Erzwungene Farben (`forced-colors: active`): das Outline-Wort fällt auf `CanvasText` zurück.
- Reduzierte Bewegung siehe „Bewegung“.

## Quellen

- [src/styles/systemwerk.css](../src/styles/systemwerk.css): Tokens, Komponentenklassen (`ds-*`, `ax*`)
- [src/styles/v2-theme.css](../src/styles/v2-theme.css): Tailwind-`@theme`, Schriftstapel, Schrift-Einbindung, Basis-Layout
- [src/styles/home.css](../src/styles/home.css): gemeinsame Bausteine und Kontaktformular der Startseite
- [src/lib/og.ts](../src/lib/og.ts): Renderer der OG-Bilder; [src/lib/ogMeta.ts](../src/lib/ogMeta.ts) und [src/lib/ogVersion.ts](../src/lib/ogVersion.ts) für Meta-Zeile und Versionskennung
- [src/tests/design-doc.test.ts](../src/tests/design-doc.test.ts): Abgleich dieser Doku mit dem Stylesheet
- `/design-system/`: lebende Referenzseite mit allen Farbfeldern, Primitiven und Komponenten
