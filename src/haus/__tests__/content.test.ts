import { describe, expect, it } from 'vitest';
import { sortProjects } from '../../lib/projectOrder';
import { buildContent, type ProjectEntry } from '../build-content';
import { splitTitle } from '../labels';

const entry = (id: string, data: Partial<ProjectEntry['data']> = {}): ProjectEntry => ({
  id,
  data: { title: id, summary: 'Kurztext', meinTeil: 'Alles', category: 'Web', ...data },
});

describe('buildContent', () => {
  it('nimmt ein neues Projekt ohne weitere Angaben als Bildtafel auf', () => {
    const { projects } = buildContent([entry('neu')]);
    expect(projects[0]).toMatchObject({
      objekt: 'bildtafel',
      zone: 'Web',
      links: [{ label: 'Projekt ansehen', href: '/projekte/neu/' }],
    });
    expect(projects[0].slot?.zone).toBe('Web');
  });

  it('übernimmt Links, Schild und Bild', () => {
    const picture = { src: '/a.webp', width: 640, height: 400 };
    const { projects } = buildContent(
      [
        entry('a', {
          appUrl: '/app/',
          demoUrl: 'https://example.org/',
          repoUrl: 'https://example.org/repo',
          schild: 'Eingestellt',
        }),
      ],
      new Map([['a', picture]])
    );
    expect(projects[0].links.map(({ label }) => label)).toEqual([
      'Projekt ansehen',
      'Missionen starten',
      'Demo öffnen',
      'Quellcode',
    ]);
    expect(projects[0]).toMatchObject({ schild: 'Eingestellt', image: picture });
  });

  it('behält Projekte ohne Platz, damit das Archiv sie nennt', () => {
    const { projects } = buildContent(Array.from({ length: 30 }, (_, i) => entry(`p${i}`)));
    expect(projects).toHaveLength(30);
    expect(projects.some(({ slot }) => !slot)).toBe(true);
  });
});

describe('sortProjects', () => {
  it('stellt die gesetzte Auswahl voran und sortiert den Rest nach Datum', () => {
    const item = (id: string, date?: string) => ({
      id,
      data: { publishedAt: date ? new Date(date) : undefined },
    });
    const sorted = sortProjects([
      item('alt', '2024-01-01'),
      item('ohne'),
      item('agora'),
      item('neu', '2026-01-01'),
      item('fisi-gui'),
    ]);
    expect(sorted.map(({ id }) => id)).toEqual(['fisi-gui', 'agora', 'neu', 'alt', 'ohne']);
  });
});

describe('splitTitle', () => {
  it.each([
    ['FiSi GUI: Prüfwerkzeug', ['FiSi GUI', 'Prüfwerkzeug']],
    ['Agora – Probe-Raum', ['Agora', 'Probe-Raum']],
    ['Ticket-Routing mit KI-Agenten', ['Ticket-Routing mit KI-Agenten']],
  ])('teilt %s', (title, parts) => {
    expect(splitTitle(title)).toEqual(parts);
  });
});
