import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Der Blog-Abschnitt der Startseite verlinkt Beiträge. Die Detailseite leitet unveröffentlichte
// Beiträge (Entwurf, Datum in der Zukunft) nach /404 um. Beide müssen denselben Maßstab
// (`isPublishedBlogPost`) anlegen, sonst verlinkt eine Zeile ins Leere.
// Wie bei den Landmarken wird die Quelle statisch geprüft; die Seite zu rendern bräuchte die
// Content-Schicht von Astro.
const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(here, '../index.astro'), 'utf8');
const frontmatter = source.match(/^---([\s\S]*?)\n---/)?.[1] ?? '';

describe('Startseite: Blog-Zeilen nur für veröffentlichte Beiträge', () => {
  it('importiert isPublishedBlogPost', () => {
    expect(frontmatter).toMatch(/import\s*\{[^}]*\bisPublishedBlogPost\b[^}]*\}\s*from/);
  });

  it('filtert die Blog-Collection mit isPublishedBlogPost, bevor die Zeilen gewählt werden', () => {
    expect(frontmatter).toMatch(
      /getCollection\(\s*'blog'\s*\)\)\s*\.filter\(\s*isPublishedBlogPost\s*\)/
    );
    expect(frontmatter).toMatch(/selectPosts\(\s*publishedPosts\b/);
  });
});
