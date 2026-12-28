# AGENTS.md

Projektregeln für KI-Agenten. Bei Widersprüchen gilt diese Datei als aktuelle Ground Truth.

## Kommunikation

- Antworte auf Deutsch; technische Bezeichner, Dateinamen, Befehle und Code bleiben im Original.
- Berichte knapp und verlinke Dateien mit Zeilenangabe.

## Pflicht-Tools

- **YOU MUST** vor klassischer Code-Exploration das passende Tool wählen:
  - `code-review-graph` für Architektur, Beziehungen, Impact und Review-Kontext.
  - `context-mode` für Datei-/Shell-/Web-Ausgaben über 20 Zeilen.
  - `Context7` für aktuelle Library-, Framework- und SDK-Dokumentation.
  - `sequential-thinking` für mehrstufige, ambige oder architektonische Entscheidungen.
- Skills werden vor Rückfragen und Code-Lesen geladen, sobald sie zur Aufgabe passen.
- Vier Prozess-Skills unter `.claude/skills/` (`explore-codebase`, `debug-issue`, `refactor-safely`, `review-changes`) steuern den Ablauf unabhängig vom gewählten Agenten.
- Modell-/Agenten-Wahl für Subagenten: siehe `docs/agents/subagent-routing.md`.

## Stack

- Astro 7.3 SSR (`output: 'server'`) mit `@astrojs/node` standalone und Node 22.
- React 19, Tailwind CSS 4 via `@tailwindcss/vite`, Astro Content Collections mit Zod.
- Eigene PostgreSQL-Datenbank, Better Auth, Vitest 4, Testing Library, ESLint und Prettier.
- Produktion: Docker-Container `alexle135-v2` hinter Traefik; Deploy über `.github/workflows/deploy.yml`.

## Kritische Befehle

Quality-Gates (CI-Parität, vor Merge lokal ausführen): `pnpm check` (astro check), `pnpm test:integration` (Admin-Login gegen echte Postgres), `pnpm check:dist` (html-validate + Link-Check + axe-core), `pnpm check:bundle` (Client-JS- und Bildbudget), `pnpm db:migrate` und `pnpm db:verify` (Postgres-Migrationen).

Für einzelne Tests: `pnpm exec vitest run path/to/test`. Content-Helper: `pnpm new:blog`, `pnpm new:projekt`.

## Architektur

- `src/layouts/V2Layout.astro` ist das öffentliche Standardlayout; `src/components/v2/` enthält den aktiven UI-Stack.
- Die Startseite ist dunkel und technisch gestaltet (Eisblau `--accent` nur für Aktion, Link und Fokus; keine Kicker über Überschriften, keine Laufnummern, keine verschachtelten Karten, keine Deko-Icons). Abschnitte in `src/components/home/`: `Hero.astro`, `LinuxKrimi.astro` (Hauptprojekt direkt unter dem Hero, Eintrag `linux-krimi-staffel-2`; zeigt ein echtes Terminalbild aus `public/media/krimi/`, nie die Titelkarte, die einen veralteten Stand nennt), `House.astro` (Hinweis auf das 3D-Haus mit einer Aufnahme aus `public/media/haus/`), `Tools.astro` („Weitere Projekte“, darunter Agora; Auswahl in `src/lib/home/tools.ts`), `Themes.astro` (vier Linkziele, drei große Themenbilder mit den Links direkt darunter), `About.astro`, `Blog.astro` (fünf neueste Beiträge über `src/lib/home/logbook.ts`, steht direkt nach dem Linux-Krimi) und `Contact.tsx`. Texte, Bilder und Links kommen aus den Content Collections. Jede Zeile ist ein echter Link und funktioniert ohne JavaScript; die Bildbühne in `RowList.astro` wechselt rein per CSS. Gemeinsame Bausteine und das Kontaktformular stehen in `src/styles/home.css`; das Formular behält Verhalten, Honeypot, Fehlermeldungen und API.
- Die Kopfzeile zeigt links das Logo (`src/components/v2/LogoMark.astro`) neben dem Schriftzug (`Wordmark.astro`).
- Der Kopf der Startseite (`V2Header` mit `overlay`, vom Layout über `headerOverlay` gesetzt) liegt über dem Hero-Bild, auf allen anderen Seiten klebt er oben. Das Hero-Bild ist das LCP-Element (`fetchpriority="high"`): Die Startseite ist SSR, `astro:assets` erzeugt dort keine Varianten, darum liegen zwei WebP-Breiten unter `public/media/hero/`, die drei Themenbilder unter `public/media/themes/` (je 640 und 1000 Pixel) und das Porträt unter `public/media/portrait/` (Quelle bleibt `src/assets/portrait/alex-portrait.webp`); Projektbilder kommen über `.src` der importierten Originale. Das Bildbudget der Startseite (`homeRasterKb` in `bundlesize.config.json`) zählt alle Adressen aus `src` und `srcset`.
- Bewegung auf der Startseite: nur `transform` und `opacity` (dazu der kurze Weichzeichner beim Bildwechsel), Hover nur bei `(hover: hover) and (pointer: fine)` und ohne Farbübergang, `prefers-reduced-motion` schaltet Einblenden aus. Die Palette (dunkel, ein Satz Token-Namen), die Schrift Archivo (`public/fonts/Archivo-Variable.woff2`) und die Tokens für Abstände, Maße, Radien und Motion stehen in `src/styles/systemwerk.css` und `src/styles/v2-theme.css`; die zweite Ansicht „Bauplan“ gibt es nicht mehr. Die Startseite bleibt serverseitig gerendert (kein Vorab-Bauen).
- `/haus/` ist die Website als begehbares 3D-Haus (`docs/adr/0010-begehbares-3d-haus.md`): `src/haus/` läuft im Browser und lädt erst nach Klick, `scripts/haus/` baut Räume und Modelle und berechnet das Licht vor (`pnpm haus:bake`, Ergebnis in `public/haus/` und `src/haus/baked.json`). Nach Änderungen an Räumen, Möbeln, Lampen, Modellen oder Plätzen neu backen; neue Projekte und Artikel erscheinen ohne Backen. Jedes Zimmer hat eine vorab gebaute Seite unter `src/pages/haus/` mit allen Inhalten als HTML; Texte zu Homelab und Person kommen aus `src/lib/home/ueberMich.ts`.
- `src/content.config.ts` definiert alle Content-Collection-Schemas (Content Layer API, glob-Loader); Schema vor Frontmatter erweitern.
- Bildquellen liegen einmal unter `src/assets/`; Varianten erzeugt der Build über `astro:assets` nur auf vorab gebauten Seiten. Feste Bildadressen bleiben in `public/`.
- Alte Adressen stehen in `src/lib/legacyRedirects.ts` (301, mit und ohne Schrägstrich, Ziel immer in der Endform). Wer einen Beitrag löscht oder zusammenlegt, trägt ihn dort ein. Öffentliche Adressen enden auf einen Schrägstrich: Das Canonical im Layout setzt ihn immer, die Middleware leitet zur Laufzeit gerenderte Seiten um.
- `src/middleware.ts` schützt `/admin/*` und `/api/admin/*`; Admin-Mutationen laufen über `src/lib/adminClient.ts`.
- `src/pages/api/contact.ts` schreibt nach `contact_messages`; Origin-Check, Rate-Limit und Honeypot nicht abschwächen.
- `apps/codehack/` ist das C#-Lernspiel auf `codehack.alex-schneider.dev`, ein eigenes Projekt mit npm, Svelte und .NET (siehe `apps/codehack/README.md`). `scripts/build-codehack.sh` baut es nach `public/codehack/` (nicht versioniert), das Homepage-Image liefert es aus, Traefik gibt der Subdomain eine eigene CSP. ESLint, Prettier und `astro check` der Homepage lassen den Ordner aus; geprüft wird er in `.github/workflows/codehack.yml`.
- `astro.config.mjs` setzt im Dev-Server die CSP aus `src/lib/security-headers.ts`, auch die Missions-CSP der Terminal-Missionen.

## Hard Rules

- **NIE** `.env`, Tokens oder Service-Role-Keys committen oder ausgeben.
- **NIE** Dateien in `dist/` bearbeiten.
- **NIE** CSP/COEP/COOP ändern, ohne den automatisierten Header-Smoke im Deploy-Workflow grün zu haben: Er prüft gegen das echte Traefik in Prod, dass die beiden Missions-App-Routen die Missions-CSP (`'wasm-unsafe-eval'`, kein `'unsafe-eval'`) ohne COEP/COOP bekommen und alle anderen Routen nur die strikte Default-CSP. Bei Verdacht auf einen gebrochenen v86-Boot zusätzlich beide Terminal-Missionen im Browser prüfen. Source of Truth und Änderungsprozess: `docs/adr/0001-security-header-csp-reverse-proxy.md`.
- **NIE** Admin-Writes am CSRF-geschützten API-Pfad vorbeiführen.
- **NIE** `--no-verify`, `--force` oder `--no-gpg-sign` ohne explizite Anweisung.
- **NIE** private Tool-Session-URLs, Tokens, Debug- oder temporäre Artefakt-Links in Commits oder dauerhafter Doku — stattdessen Issues/PRs/ADRs referenzieren. Durchgesetzt via `.githooks/commit-msg` (Aktivierung: `git config core.hooksPath .githooks`).
- Neue öffentliche Seiten verwenden `V2Layout`.
- `PUBLIC_GA_MEASUREMENT_ID` und `PUBLIC_BUILD_SHA` (Kurz-SHA des Deploys für die Footer-Betriebszeile, kein Geheimnis) sind optionale Docker-Build-Args; `DATABASE_URL`, `BETTER_AUTH_SECRET` und andere Server-Secrets kommen nur über Runtime-Env.
- Kleine Fixes bleiben klein; keine ungefragten Refactors oder Änderungen an fremden Worktree-Modifikationen.

## Workflow

- Vor Änderungen Branch, Status und betroffene Dateien prüfen; PR-Workflow ist der Standard.
- Tickets aus einem Epic abarbeiten: `docs/agents/ticket-ausfuehrung.md` (Ablauf, Code-Graph, Gates, CI, Fertig-Punkt).
- Ohne geplante Dependency-Änderung immer `pnpm install --frozen-lockfile` (wie in der CI). Ein Standard-`pnpm install` löst SemVer-Ranges gegen den aktuellen Registry-Stand neu auf und erzeugt tausende Lockfile-Diff-Zeilen (#279); Lockfile-Änderungen gehören ausschließlich in eigene Dependency- oder Chore-PRs.
- Tests nach Risiko wählen: fokussierter Test zuerst, dann `pnpm test:run`, `pnpm lint` und `pnpm build` bei gemeinsam genutzten oder produktionsrelevanten Änderungen; vor Merge zusätzlich `pnpm check` und bei UI-/Build-Bezug `pnpm check:dist` sowie `pnpm check:bundle`.
- Interne Plan-, Deployment- und Security-Details liegen nicht in der öffentlichen `docs/`-Doku; relevante Projektregeln stehen in dieser Datei und in `README.md`.

## Token Efficiency

- Never re-read files you just wrote or edited. You know the contents.
- Never re-run commands to "verify" unless the outcome was uncertain.
- Don't echo back large blocks of code or file contents unless asked.
- Batch related edits into single operations. Don't make 5 edits when 1 handles it.
- Skip confirmations like "I'll continue..." Just do it.
- If a task needs 1 tool call, don't use 3. Plan before acting.
- Do not summarize what you just did unless the result is ambiguous or you need additional input.
