# Architektur

Diese Datei beschreibt den aktuellen Produktionszustand. Sie ist die technische
Quelle der Wahrheit, wenn externe Reports, alte Hosting-Dateien oder lokale
Experimente abweichende Signale liefern.

## Runtime

alex-schneider.dev läuft als Astro-SSR-Anwendung mit `@astrojs/node` im
Standalone-Modus auf Node.js 22. Der Build erzeugt den Server-Einstieg unter
`dist/server/entry.mjs`; lokal startet `pnpm start` genau diesen Entry.

Die öffentliche Oberfläche nutzt Astro-Seiten, React-Komponenten und Tailwind
CSS 4. `src/layouts/V2Layout.astro` ist das Standardlayout für öffentliche
Seiten. Strukturierte Inhalte liegen in Astro Content Collections und werden in
`src/content.config.ts` typisiert.

## Oberflächen

- `src/pages/` enthält öffentliche Seiten, Admin-Routen und API-Routen.
- `src/components/v2/` enthält den aktiven öffentlichen UI-Stack.
- `src/components/home/` enthält die Abschnitte der Startseite: Hero mit Bild, Linux-Krimi als
  Hauptprojekt, weitere Projekte, Themen, Über mich, Blog und Kontakt. Texte, Bilder und
  Links kommen aus den Content Collections; jede Zeile ist ein echter Link und
  funktioniert ohne JavaScript, der Bildwechsel an den Listen läuft allein per
  CSS. Hero-Bild (`public/media/hero/`) und Themenbilder (`public/media/themes/`) liegen als fertige WebP-Breiten in `public/`, weil
  `astro:assets` auf der SSR-Startseite keine Varianten erzeugt. Das
  Kontaktformular (`Contact.tsx`) behält Versandweg, Honeypot und Fehlermeldungen.
  Die Startseite wird weiterhin pro Anfrage gerendert.
- `src/content/` enthält Blogbeiträge, Projekte und strukturierte
  JSON-Inhalte.
- `src/lib/` bündelt Serverlogik für Auth, Datenbankzugriff, Rate-Limits,
  dynamische OG-Bilder und fachliche Hilfsfunktionen.

## Admin Und Auth

Der Admin-Bereich unter `/admin/*` umfasst ausschließlich Login (`/admin/login`),
Dashboard (`/admin/dashboard`) und Kontaktnachrichten-Eingang
(`/admin/messages/`, API unter `/api/admin/messages`). Der frühere Post- und
Projekt-Editor samt den DB-Tabellen `posts` und `projects` wurde entfernt
(#140); Blogbeiträge und Projekte kommen ausschließlich aus den
Markdown-Content-Collections unter `src/content/`. `src/middleware.ts` schützt
Admin-Seiten und Admin-APIs vor unautorisiertem Zugriff.

Better Auth und eigene Session-Helfer verwalten Admin-Authentifizierung und
Session-Cookies. Schreibende Admin-Routen dürfen nicht am CSRF-geschützten
API-Pfad vorbei implementiert werden.

## Daten

Die Anwendung nutzt eine eigene PostgreSQL-Datenbank. Runtime-Secrets wie
`DATABASE_URL` und `BETTER_AUTH_SECRET` werden nicht in das Image eingebettet,
nicht in das Repository geschrieben und nur als serverseitige Environment-Werte
bereitgestellt.

Migrationen und Schema-Prüfungen laufen über:

```bash
pnpm db:migrate
pnpm db:verify
```

## Kontaktformular

`src/pages/api/contact.ts` ist der zentrale Kontakt-API-Pfad. Der Pfad kombiniert
Origin-Prüfung, Honeypot, Rate-Limit und Persistenz in `contact_messages`.

Das Rate-Limit läuft über eine austauschbare `RateLimitStore`-Abstraktion
(`src/lib/rateLimit.ts`). In Produktion (NODE_ENV=production + DATABASE_URL)
wird automatisch `PostgresRateLimitStore` aktiviert — der Zustand liegt in der
Tabelle `rate_limit_hits` (Fixed-Window-Zähler, atomar per
`INSERT … ON CONFLICT … DO UPDATE … RETURNING`) und ist damit über mehrere
Prozesse/Container hinweg geteilt und übersteht Neustarts, ohne zusätzliche
Infrastruktur (kein Redis). Der Schlüssel speichert keine Klartext-IP, sondern
den gesalzenen SHA-256-Hash (`CONTACT_IP_SALT`, identisch zu
`contact_messages.ip_hash` via `src/lib/ipHash.ts`); fehlt `CONTACT_IP_SALT` in
Produktion, schlägt der Start (`docker-compose.prod.yml`) bzw. der Aufruf laut
fehl. Abgelaufene Fenster (älter als das längste Bucket-Fenster) werden beim
Schreiben deterministisch über `rate_limit_hits_window_start_idx` gelöscht.
Fällt die DB beim Check kurzzeitig aus, geht der Store bewusst fail-open (loggt
und lässt durch) statt die Endpunkte mit 500 lahmzulegen — siehe Klassendoc von
`PostgresRateLimitStore`. Dev/Tests nutzen weiterhin `InMemoryRateLimitStore`.

### Client-IP-Ableitung hinter Cloudflare und Traefik (#261, #133)

Die reale Kette in Produktion ist `Besucher → Cloudflare-Edge → Traefik → Node`.
`getClientIp()` vertraut Proxy-Headern NUR, wenn `TRUST_PROXY=true` gesetzt ist
(Default in `docker-compose.prod.yml`). Ohne Trust zählt die direkte
Peer-Adresse (`APIContext.clientAddress`, von Astro direkt vom TCP-Socket
gelesen). Mit Trust wird der LETZTE `X-Forwarded-For`-Eintrag als direkter
Vorgänger vor Traefik ausgewertet; frühere Einträge sind client-fälschbar und
werden ignoriert. `CF-Connecting-IP` wird NUR dann verwendet, wenn dieser letzte
Hop in den veröffentlichten Cloudflare-IPv4/IPv6-Bereichen liegt (inkl.
IPv4-mapped IPv6 wie `::ffff:173.245.48.1`) und eine gültige IP ohne Zone-ID
enthält; direkte Requests ohne Cloudflare-Hop können den Header nicht fälschen.
Fehlt `X-Forwarded-For`, fällt `getClientIp()` auf `X-Real-IP` und dann auf
`clientAddress` zurück.

Voraussetzung auf der Traefik-Seite: `entryPoints.*.forwardedHeaders.notAppendXForwardedFor`
darf nicht gesetzt sein (Traefiks Default ist, den beobachteten Peer an
X-Forwarded-For anzuhängen, statt den Header 1:1 durchzureichen). Die
Traefik-Static-Config liegt außerhalb dieses Repos; falls sie geändert wird,
muss diese Einstellung erhalten bleiben, sonst liest `getClientIp()` mit
TRUST_PROXY=true die falsche (client-kontrollierte) Adresse.

## Deployment

Der aktive Produktionspfad ist Docker hinter Traefik. `Dockerfile` und
`docker-compose.prod.yml` bilden den Container. `.github/workflows/deploy.yml`
synchronisiert den Quellstand auf den VPS, baut bzw. startet den Container neu
und führt Smoke-Checks aus.

Netlify- oder Vercel-Static-Deployments sind kein aktiver Produktionspfad in
diesem Repository. Solche Konfigurationen sollten nur wieder auftauchen, wenn
sie bewusst gepflegt und in dieser Datei dokumentiert werden.

## Security-Hardening

- Admin-Sessions verwenden HttpOnly-Cookies.
- Schreibende Admin-Routen prüfen CSRF.
- Kontaktanfragen durchlaufen Origin-Prüfung, Honeypot und Rate-Limit.
- CSP/COEP/COOP sind für WebContainer-Seiten relevant und dürfen nicht ohne
  manuelle Tests der Terminal-Missionen geändert werden. Source of Truth,
  Änderungsprozess und Sonderfall WebContainer: `docs/adr/0001-security-header-csp-reverse-proxy.md`.
- `PUBLIC_GA_MEASUREMENT_ID` ist ein optionaler öffentlicher Build-/Runtime-Wert.
- `DATABASE_URL`, `BETTER_AUTH_SECRET` und andere Server-Secrets bleiben
  Runtime-Secrets und werden nicht in Logs, Docs, Commits oder Client-Bundles
  ausgegeben.

## Quality Gates

Vor produktionsrelevanten Änderungen sollten risikogerecht diese Gates laufen:

```bash
pnpm check
pnpm test:run
pnpm test:integration
pnpm lint
pnpm build
pnpm check:dist
pnpm check:bundle
pnpm db:migrate
pnpm db:verify
```

Für kleinere Dokumentations- oder Hygiene-Änderungen reichen fokussierte Gates,
zum Beispiel `pnpm lint` und `pnpm check:hygiene`.
