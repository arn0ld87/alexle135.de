import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEGACY_REDIRECTS, legacyRedirectTarget, withTrailingSlash } from '../legacyRedirects';

const CONTENT = resolve(__dirname, '../../content');
const entries = Object.entries(LEGACY_REDIRECTS);

describe('legacyRedirects', () => {
  it.each(entries)('%s führt mit und ohne Schrägstrich direkt ans Ziel', (from, to) => {
    expect(legacyRedirectTarget(from)).toBe(to);
    if (!from.endsWith('.html')) expect(legacyRedirectTarget(`${from}/`)).toBe(to);
    // Keine Kette: Das Ziel ist selbst keine alte Adresse und hat schon die Endform.
    expect(legacyRedirectTarget(to)).toBeUndefined();
    expect(withTrailingSlash(to)).toBe(to);
  });

  it('leitet keinen Beitrag um, den es noch gibt, und zeigt auf vorhandene Einträge', () => {
    for (const [from, to] of entries) {
      const old = from.match(/^\/blog\/([^/]+)$/)?.[1];
      if (old) expect(existsSync(`${CONTENT}/blog/${old}.md`), from).toBe(false);
      const [, kind, slug] = to.match(/^\/(blog|projekte)\/([^/]+)\/$/) ?? [];
      if (!slug) continue;
      const folder = kind === 'blog' ? 'blog' : 'projects';
      expect(existsSync(`${CONTENT}/${folder}/${slug}.md`), to).toBe(true);
    }
  });

  it('kennt nur eingetragene Adressen', () => {
    expect(legacyRedirectTarget('/')).toBeUndefined();
    expect(legacyRedirectTarget('/constructor')).toBeUndefined();
    expect(legacyRedirectTarget('/blog/fisi-tools-2/')).toBeUndefined();
  });

  it('hängt den Schrägstrich nur an Seiten an', () => {
    expect(withTrailingSlash('/kontakt')).toBe('/kontakt/');
    expect(withTrailingSlash('/kontakt/')).toBe('/kontakt/');
    expect(withTrailingSlash('/')).toBe('/');
    expect(withTrailingSlash('/rss.xml')).toBe('/rss.xml');
    expect(withTrailingSlash('/og/fisi.png')).toBe('/og/fisi.png');
  });
});
