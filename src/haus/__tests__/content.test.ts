import { describe, expect, it } from 'vitest';
import { sortProjects } from '../../lib/projectOrder';
import { GRUNDSAETZE, HOMELAB } from '../../lib/home/ueberMich';
import {
  buildArticles,
  buildContent,
  buildStations,
  type ArticleEntry,
  type ProjectEntry,
} from '../build-content';
import { splitTitle } from '../labels';
import { STATIONS } from '../stations';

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

const post = (id: string, readingTime = '6 Min. Lesezeit'): ArticleEntry => ({
  id,
  data: { title: id, summary: 'Kurztext', tags: ['Docker'], publishedAt: new Date('2026-12-24') },
  readingTime,
});

describe('buildArticles', () => {
  it('macht aus jedem Artikel ein Buch mit Datum und Lesezeit', () => {
    const [first] = buildArticles([post('neu')]);
    expect(first).toMatchObject({
      id: 'neu',
      date: '24. Dezember 2026',
      minutes: 6,
      topic: 'Docker',
      book: { compartment: 0, open: true },
    });
  });
});

describe('buildStations', () => {
  it('hat für jeden Platz einen Text', () => {
    const stations = buildStations();
    expect(stations.map(({ id }) => id)).toEqual(STATIONS.map(({ id }) => id));
    for (const { title, text, points } of stations) {
      expect(title).toBeTruthy();
      expect(text.length + (points?.length ?? 0)).toBeGreaterThan(0);
    }
    expect(stations.find(({ id }) => id === 'grundsaetze')?.points).toHaveLength(
      GRUNDSAETZE.length
    );
  });

  it('verlinkt nur Artikel, die es gibt', () => {
    const links = (ids: string[]) =>
      buildStations(buildArticles(ids.map((id) => post(id)))).find(({ id }) => id === 'proxmox')!
        .links;
    expect(links([])).toEqual([]);
    expect(links(['selfhosted-setup-2025-ohne-google'])).toEqual([
      { label: 'Artikel lesen', href: '/blog/selfhosted-setup-2025-ohne-google/' },
    ]);
  });

  it('nennt im Serverraum weder Anbieter noch Adressen', () => {
    const text = JSON.stringify(buildStations().filter(({ room }) => room === 'serverraum'));
    expect(HOMELAB.teile.length).toBe(4);
    expect(text).not.toMatch(/netcup|contabo|\d{1,3}(\.\d{1,3}){3}/i);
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
