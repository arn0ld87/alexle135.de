import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import { TOOL_IDS, selectTools, type ToolEntryLike } from '../tools';

function entry(id: string, data: Partial<ToolEntryLike['data']> = {}): ToolEntryLike {
  return { id, data: { title: `Titel ${id}`, summary: `Kurzfassung ${id}`, ...data } };
}

describe('selectTools', () => {
  it('liefert bei leerer Eingabe ein leeres Array', () => {
    expect(selectTools([])).toEqual([]);
  });

  it('folgt der Reihenfolge der Ids, nicht der der Eingabe', () => {
    const entries = [...TOOL_IDS].reverse().map((id) => entry(id));
    expect(selectTools(entries).map((row) => row.slug)).toEqual([...TOOL_IDS]);
  });

  it('lässt Einträge weg, die nicht in der Liste stehen oder fehlen', () => {
    const rows = selectTools([entry('compose-builder'), entry('etwas-anderes')]);
    expect(rows.map((row) => row.slug)).toEqual(['compose-builder']);
  });

  it('bildet href, Titel und Kurzfassung aus dem Eintrag', () => {
    const [row] = selectTools(
      [entry('ticket-routing', { title: 'Ticket-Routing' })],
      ['ticket-routing']
    );
    expect(row.href).toBe('/projekte/ticket-routing/');
    expect(row.title).toBe('Ticket-Routing');
    expect(row.summary).toBe('Kurzfassung ticket-routing');
  });

  it('übernimmt Bild und Alternativtext, ohne Bild bleibt image leer', () => {
    const rows = selectTools(
      [
        entry('compose-builder', {
          heroImage: { src: '/_astro/a.webp', width: 1200, height: 800 },
          heroImageAlt: 'Beschreibung',
        }),
        entry('csharp-trainer'),
      ],
      ['compose-builder', 'csharp-trainer']
    );
    expect(rows[0].image).toEqual({
      src: '/_astro/a.webp',
      width: 1200,
      height: 800,
      alt: 'Beschreibung',
    });
    expect(rows[1].image).toBeUndefined();
  });
});

describe('Startseiten-Werkzeuge gegen die echte Collection', () => {
  it.each(TOOL_IDS)(
    '%s hat einen Eintrag mit Titel, Kurzfassung und Bild samt Alternativtext',
    (id) => {
      const { data } = matter(readFileSync(`src/content/projects/${id}.md`, 'utf8'));
      expect(data.title).toEqual(expect.any(String));
      expect(data.summary).toEqual(expect.any(String));
      expect(data.heroImage).toEqual(expect.any(String));
      expect(data.heroImageAlt).toEqual(expect.any(String));
    }
  );
});
