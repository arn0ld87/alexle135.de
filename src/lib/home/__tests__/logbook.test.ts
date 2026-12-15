import { describe, expect, it, vi } from 'vitest';
import { selectPosts } from '../logbook';

type Entry = Parameters<typeof selectPosts>[0][number];

function post(id: string, data: Partial<Entry['data']> = {}, body = 'Ein kurzer Text.'): Entry {
  return {
    id,
    body,
    data: {
      title: `Titel ${id}`,
      summary: `Kurzfassung ${id}`,
      publishedAt: new Date('2026-08-07T00:00:00.000Z'),
      tags: [],
      ...data,
    },
  };
}

describe('selectPosts', () => {
  it('liefert bei leerer Eingabe ein leeres Array', () => {
    expect(selectPosts([])).toEqual([]);
  });

  it('sortiert nach Datum absteigend und begrenzt auf acht Zeilen', () => {
    const entries = Array.from({ length: 11 }, (_, i) =>
      post(`p${String(i).padStart(2, '0')}`, {
        publishedAt: new Date(Date.UTC(2026, 0, i + 1)),
      })
    );
    const rows = selectPosts(entries);
    expect(rows).toHaveLength(8);
    expect(rows.map((r) => r.slug)).toEqual([
      'p10',
      'p09',
      'p08',
      'p07',
      'p06',
      'p05',
      'p04',
      'p03',
    ]);
  });

  it('respektiert ein anderes Limit', () => {
    const entries = [post('a'), post('b'), post('c')];
    expect(selectPosts(entries, 2)).toHaveLength(2);
    expect(selectPosts(entries, 0)).toEqual([]);
  });

  it('sortiert bei gleichem Datum nach Slug und bei jedem Aufruf gleich', () => {
    const same = new Date('2026-05-01T00:00:00.000Z');
    const a = [
      post('b', { publishedAt: same }),
      post('c', { publishedAt: same }),
      post('a', { publishedAt: same }),
    ];
    const b = [...a].reverse();
    expect(selectPosts(a).map((r) => r.slug)).toEqual(['a', 'b', 'c']);
    expect(selectPosts(b).map((r) => r.slug)).toEqual(['a', 'b', 'c']);
  });

  it('bildet href, Titel, Kurzfassung und Tags aus dem Eintrag', () => {
    const [r] = selectPosts([
      post('docker-compose', {
        title: 'Docker Compose im Alltag',
        summary: 'Warum ich Compose liebe.',
        tags: ['Docker', 'Betrieb'],
      }),
    ]);
    expect(r.slug).toBe('docker-compose');
    expect(r.href).toBe('/blog/docker-compose/');
    expect(r.title).toBe('Docker Compose im Alltag');
    expect(r.summary).toBe('Warum ich Compose liebe.');
    expect(r.tags).toEqual(['Docker', 'Betrieb']);
    expect(r.firstTag).toBe('Docker');
  });

  it('bildet das Datum als TT.MM.JJ in UTC; 00:00 UTC behält seinen Kalendertag', () => {
    const [r] = selectPosts([post('a', { publishedAt: new Date('2026-08-07T00:00:00.000Z') })]);
    expect(r.date).toBe('07.08.26');
    expect(r.isoDate).toBe('2026-08-07');

    const [late] = selectPosts([post('b', { publishedAt: new Date('2026-12-31T23:59:59.000Z') })]);
    expect(late.date).toBe('31.12.26');
  });

  it('schreibt das Datum aus: das Jahr nur beim ersten Beitrag und bei abweichendem Jahr', () => {
    const rows = selectPosts([
      post('a', { publishedAt: new Date('2026-12-07T00:00:00.000Z') }),
      post('b', { publishedAt: new Date('2026-12-05T00:00:00.000Z') }),
      post('c', { publishedAt: new Date('2025-11-28T00:00:00.000Z') }),
    ]);
    expect(rows.map((r) => r.dateLabel)).toEqual([
      '7. Dezember 2026',
      '5. Dezember',
      '28. November 2025',
    ]);
  });

  it('setzt Einträge ohne Datum ans Ende, ohne Datumsangabe', () => {
    const rows = selectPosts([
      post('ohne', { publishedAt: undefined }),
      post('mit', { publishedAt: new Date('2020-01-01T00:00:00.000Z') }),
    ]);
    expect(rows.map((r) => r.slug)).toEqual(['mit', 'ohne']);
    expect(rows[1].date).toBeUndefined();
    expect(rows[1].dateLabel).toBeUndefined();
    expect(rows[1].isoDate).toBeUndefined();
  });

  it('nimmt die Lesezeit aus dem Frontmatter', () => {
    const readingTimeOf = vi.fn(() => 'berechnet');
    const [r] = selectPosts([post('a', { readingTime: '18 Min.' })], 8, readingTimeOf);
    expect(r.readingTime).toBe('18 Min.');
    expect(readingTimeOf).not.toHaveBeenCalled();
  });

  it('berechnet die Lesezeit aus dem Beitragstext, wenn sie im Frontmatter fehlt', () => {
    const readingTimeOf = vi.fn((text: string) => `${text.length} Zeichen`);
    const [r] = selectPosts([post('a', {}, 'abcde')], 8, readingTimeOf);
    expect(readingTimeOf).toHaveBeenCalledWith('abcde');
    expect(r.readingTime).toBe('5 Zeichen');
  });

  it('übergibt einen leeren Text, wenn der Beitrag keinen Körper hat', () => {
    const readingTimeOf = vi.fn((text: string) => `[${text}]`);
    const entry = post('a');
    delete entry.body;
    const [r] = selectPosts([entry], 8, readingTimeOf);
    expect(readingTimeOf).toHaveBeenCalledWith('');
    expect(r.readingTime).toBe('[]');
  });

  it('lässt firstTag fehlen, wenn der Eintrag keine Tags hat', () => {
    const [r] = selectPosts([post('a', { tags: [] })]);
    expect(r.tags).toEqual([]);
    expect(r.firstTag).toBeUndefined();
  });

  it('verändert die Eingabe nicht und kopiert die Tags', () => {
    const entries = [post('b', { publishedAt: new Date('2026-01-01T00:00:00.000Z') }), post('a')];
    const copy = [...entries];
    const rows = selectPosts(entries);
    expect(entries).toEqual(copy);
    rows[0].tags.push('x');
    expect(entries[0].data.tags).toEqual([]);
  });
});
