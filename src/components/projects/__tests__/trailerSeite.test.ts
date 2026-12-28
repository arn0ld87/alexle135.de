// @vitest-environment node
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { describe, expect, it, vi } from 'vitest';

// content.config.ts ruft defineCollection aus astro:content auf; der Stub kennt es nicht.
vi.mock('astro:content', () => ({ defineCollection: (config: unknown) => config }));

const { projektTrailerSchema } = await import('../../../content.config');

const lade = (id: string) =>
  projektTrailerSchema.parse(
    matter(readFileSync(`src/content/projects/${id}.md`, 'utf8')).data.trailer
  );

// Laufzeit aus dem mvhd-Kopf (Version 0): Zeitbasis bei +16, Dauer bei +20 ab dem Typfeld.
const sekunden = (pfad: string) => {
  const video = readFileSync(`public${pfad}`);
  const mvhd = video.indexOf('mvhd');
  expect(video[mvhd + 4]).toBe(0);
  return video.readUInt32BE(mvhd + 20) / video.readUInt32BE(mvhd + 16);
};

describe.each(['terminal-missionen', 'linux-krimi-staffel-2'])('Trailer-Seite %s', (id) => {
  it('nennt die echte Laufzeit beider Videodateien', () => {
    const { src, srcKlein, seite } = lade(id);
    const [, min = '0', sek = '0'] = /^PT(?:(\d+)M)?(?:(\d+)S)?$/.exec(seite!.dauer)!;
    const dauer = Number(min) * 60 + Number(sek);
    expect(Math.floor(sekunden(src))).toBe(dauer);
    expect(Math.floor(sekunden(srcKlein!))).toBe(dauer);
  });

  it('lehnt ein Hochladedatum ohne Zeitzone ab', () => {
    const trailer = lade(id);
    const seite = { ...trailer.seite, hochgeladen: '2026-10-23T05:25:00' };
    expect(projektTrailerSchema.safeParse({ ...trailer, seite }).success).toBe(false);
  });
});

it('Titel und Beschreibung sind je Trailer eindeutig', () => {
  const a = lade('terminal-missionen').seite!;
  const b = lade('linux-krimi-staffel-2').seite!;
  expect(a.titel).not.toBe(b.titel);
  expect(a.beschreibung).not.toBe(b.beschreibung);
});
