# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Leute in Systemhäusern und IT-Abteilungen, die einschätzen wollen, wie Alex arbeitet. Sie haben wenig Zeit und suchen Belege statt Behauptungen.
- Andere Entwickler und Self-Hoster, die über einen Blogbeitrag kommen und ein konkretes Problem lösen wollen.
- Umschüler und Azubis (FISI), die mit dem Linux-Krimi und den Lernwerkzeugen üben.

## Product Purpose

Persönliche Website von Alexander Schneider aus Leipzig, in Umschulung zum Fachinformatiker für Systemintegration. Sie ist Schaufenster, Blog und Portfolio. Erfolg heißt: Wer die Startseite verlässt, weiß, wer Alex ist, was er selbst gebaut hat und wo er das nachprüfen kann.

## Positioning

Alles, was hier gezeigt wird, hat Alex selbst gebaut oder selbst ausprobiert, und vieles davon läuft auf seinem eigenen Server, auch diese Seite. Die Beiträge entstehen, indem er die Schritte wirklich ausführt.

## Operating Context

- Astro SSR hinter Traefik auf dem eigenen Server, Deploy über GitHub Actions.
- Inhalte liegen als Content Collections im Repo (`src/content/`).
- Fachsprache: `CONTEXT.md`. Seitenziele: `docs/PAGE_GOALS.md`.

## Capabilities and Constraints

- Startseite: Vorstellung, Linux-Krimi als Hauptprojekt, weitere Projekte, Themen, Über mich, fünf neueste Beiträge, Kontaktformular.
- Jede Zeile in Werkzeuge, Themen und Blog bleibt ein echter Link und funktioniert ohne JavaScript.
- Strikte CSP, Schriften und Bilder selbst gehostet, Bundle- und Bildbudget in der CI.
- Keine Preise, keine Angebote, keine Conversion-Fiktion.

## Brand Commitments

- Name: Alexander Schneider, Domain `alex-schneider.dev`.
- Logo: Schriftzug „Alex-Schneider.dev“ (`src/components/v2/Wordmark.astro`), Bildmarke `public/brand/as-mark.svg` (Bogen mit orangem Keil).
- Ton: Ich-Form, direkt, ohne Schönfärberei. Deutsch, Du-Ansprache.
- Vom Nutzer gesetzt (2026-12-15): asymmetrisches Editorial-/Swiss-Raster, markante Typografie, mutige Kontraste. Keine Lila-/Blau-Verläufe, keine verschachtelten Karten, kein SaaS-Template, keine Bilder mit 3D-/Plastik-Look. Ausnahme (2026-12-25): das begehbare 3D-Haus unter `/haus/`, siehe `docs/adr/0010-begehbares-3d-haus.md`.

## Evidence on Hand

- Porträtfoto, schwarzweiß: `src/assets/portrait/alex-portrait.webp`
- Projektbilder: `src/assets/projects/`
- Comicfigur „Alexander“ aus dem Linux-Krimi: `src/assets/missions/`
- Projekte und Beiträge: `src/content/projects/`, `src/content/blog/`
- Es gibt keine Kundenstimmen, keine Nutzerzahlen und keine Firmenreferenzen. Nichts davon erfinden.

## Product Principles

1. Zeigen statt behaupten: jede Aussage führt zu etwas, das man öffnen kann.
2. Die Person ist sichtbar. Das ist Alex' Seite, keine Agenturseite.
3. Grenzen offen nennen: Umschulung, Beta-Stand, was noch nicht trägt.
4. Der Inhalt steht vorn, die Oberfläche erklärt sich nicht selbst.

## Accessibility & Inclusion

WCAG 2.2 AA, Bedienung per Tastatur, `prefers-reduced-motion`. axe-core läuft im Gate `check:dist`.
