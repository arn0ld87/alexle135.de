/**
 * Dauerhafte Weiterleitungen für Adressen, die es nicht mehr gibt.
 *
 * Schlüssel stehen ohne Schrägstrich am Ende, die Suche nimmt beide Formen an. Ziele stehen in
 * der endgültigen Form mit Schrägstrich, damit nie eine Kette entsteht.
 */
export const LEGACY_REDIRECTS: Readonly<Record<string, string>> = {
  '/kontakt.html': '/kontakt/',
  '/Haus': '/haus/',
  '/projekte/space-shooter-game': '/projekte/',
  '/demos/ticket-routing': '/projekte/ticket-routing/',
  '/projekte/m2-schnittstelle-vortrag': '/projekte/m2-schnittstelle/',

  // Blog, 28.12.2026: in andere Beiträge oder Projektseiten eingearbeitet
  '/blog/astro-pm2-deploy': '/blog/nginx-reverse-proxy-einrichten-ssl/',
  '/blog/code-review-graph-tree-sitter-knowledge-graph':
    '/blog/context-mode-claude-code-token-sparen/',
  '/blog/csharp-trainer-fisi-browser': '/projekte/csharp-trainer/',
  '/blog/devops-einstieg-ci-cd-praxis': '/blog/github-actions-ci-cd-tutorial-fisi/',
  '/blog/fisi-abschlussarbeit-skill-oberflaeche': '/blog/fisi-gui-ihk-abschlussprojekt/',
  '/blog/fisi-tools': '/blog/ki-tools-fisi-umschulung-2025/',
  '/blog/interaktive-linux-tutorials-terminal-lernen':
    '/blog/linux-lernen-strategien-fisi-umschueler/',
  '/blog/ki-tools-sysadmins-2025': '/blog/ki-tools-fisi-umschulung-2025/',
  '/blog/kubernetes-realitaet': '/blog/docker-compose-beispiele/',
  '/blog/proxmox-homelab': '/blog/selfhosted-setup-2025-ohne-google/',

  // Blog, 28.12.2026: entfernt, Ziel ist das nächstliegende Thema
  '/blog/alexle135-update-dezember-2025': '/changelog/',
  '/blog/devops-trends-2025-einsteiger': '/blog/github-actions-ci-cd-tutorial-fisi/',
  '/blog/it-automatisierung-kleine-unternehmen': '/projekte/roi-rechner/',
  '/blog/podman-docker-alternative-2025': '/blog/docker-container-einfach-erklaert/',
  '/blog/terminal-missionen-launch-dezember-2025': '/projekte/terminal-missionen/',
  '/blog/vibe-coding-gemini-3-google-ai-studio': '/blog/',
};

/** Ziel für eine alte Adresse, mit oder ohne Schrägstrich am Ende. */
export function legacyRedirectTarget(pathname: string): string | undefined {
  const key = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return Object.hasOwn(LEGACY_REDIRECTS, key) ? LEGACY_REDIRECTS[key] : undefined;
}

/**
 * Öffentliche Seiten haben eine Adresse, und die endet auf einen Schrägstrich. Dateien wie
 * `/rss.xml` und die Startseite bleiben, wie sie sind.
 */
export function withTrailingSlash(pathname: string): string {
  if (pathname.endsWith('/')) return pathname;
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  return last.includes('.') ? pathname : `${pathname}/`;
}
