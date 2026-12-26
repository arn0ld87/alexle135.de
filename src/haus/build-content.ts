/** Turns collection entries into the content of the 3D house. Runs at build time only. */
import { BEGRUESSUNG } from '../lib/home/begruessung';
import { GRUNDSAETZE, HOMELAB, KONTAKT, UEBER_MICH } from '../lib/home/ueberMich';
import type {
  HouseArticle,
  HouseContent,
  HouseLink,
  HouseProject,
  HouseStation,
  Picture,
} from './content';
import { ROOMS } from './plan';
import { placeBooks } from './shelf';
import { placeProjects, type Zone } from './slots';
import { STATIONS } from './stations';

export interface ProjectEntry {
  id: string;
  data: {
    title: string;
    summary: string;
    meinTeil: string;
    category: Zone;
    objekt?: string;
    schild?: string;
    appUrl?: string;
    appLabel?: string;
    demoUrl?: string;
    repoUrl?: string;
  };
}

export interface ArticleEntry {
  id: string;
  data: { title: string; summary: string; tags: string[]; publishedAt?: Date };
  /** Such as "7 Min. Lesezeit". */
  readingTime: string;
}

type Pictures = ReadonlyMap<string, Picture>;

function linksOf({ id, data }: ProjectEntry): HouseLink[] {
  const links: HouseLink[] = [{ label: 'Projekt ansehen', href: `/projekte/${id}/` }];
  if (data.appUrl) links.push({ label: data.appLabel ?? 'Missionen starten', href: data.appUrl });
  if (data.demoUrl)
    links.push({ label: (!data.appUrl && data.appLabel) || 'Demo öffnen', href: data.demoUrl });
  if (data.repoUrl) links.push({ label: 'Quellcode', href: data.repoUrl });
  return links;
}

/** Newest article first; `pictures` holds the picture for each entry id. */
export function buildArticles(
  entries: readonly ArticleEntry[],
  pictures: Pictures = new Map()
): HouseArticle[] {
  const day = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: 'UTC' });
  const items = entries.map(({ id, data, readingTime }): HouseArticle => ({
    id,
    title: data.title,
    summary: data.summary,
    date: data.publishedAt ? day.format(data.publishedAt) : '',
    minutes: Number.parseInt(readingTime, 10) || 5,
    topic: data.tags[0] ?? '',
    image: pictures.get(id),
  }));
  const books = placeBooks(items);
  return items.map((item, i) => ({ ...item, book: books[i] }));
}

/** What the things in server room, living room and at the front door say. */
export function buildStations(articles: readonly HouseArticle[] = []): HouseStation[] {
  const read = (id: string, label?: string): HouseLink[] => {
    const article = articles.find((entry) => entry.id === id);
    return article ? [{ label: label ?? article.title, href: `/blog/${id}/` }] : [];
  };
  const more: Record<(typeof HOMELAB.teile)[number]['id'], HouseLink[]> = {
    vps: [...read('traefik-v3-docker-reverse-proxy'), ...read('docker-compose-beispiele')],
    tailnet: read('selfhosted-setup-2025-ohne-google'),
    dns: [],
    rechner: [],
  };
  const texts: Record<string, Omit<HouseStation, 'id' | 'room'>> = Object.fromEntries(
    HOMELAB.teile.map((teil) => [
      teil.id,
      {
        title: teil.titel,
        text: [`${'haus' in teil ? teil.haus : teil.satz}.`],
        links: more[teil.id],
      },
    ])
  );
  const lab = articles.find(({ id }) => id === 'proxmox-homelab');
  texts.proxmox = {
    title: 'Proxmox-Heimlabor',
    text: [HOMELAB.text, ...(lab ? [`${lab.summary}.`] : [])],
    links: read('proxmox-homelab', 'Artikel lesen'),
  };
  texts.ich = {
    title: 'Alexander Schneider',
    text: [UEBER_MICH.vorspann],
    links: [
      { label: 'Mehr über mich', href: '/ueber-mich/' },
      { label: 'Kompetenzen', href: '/kompetenzen/' },
      { label: 'Zertifikate', href: '/certifications/' },
    ],
  };
  texts.weg = {
    title: UEBER_MICH.weg.titel,
    text: [UEBER_MICH.weg.text, UEBER_MICH.weg.umschulung],
    links: [{ label: 'FISI-Lernpfad mit Tutorials und Tools', href: '/fisi/' }],
  };
  texts.grundsaetze = {
    title: UEBER_MICH.grundsaetzeTitel,
    text: [],
    points: GRUNDSAETZE.map((satz) => ({ ...satz })),
    links: [],
  };
  texts.suche = {
    title: UEBER_MICH.suche.titel,
    text: [UEBER_MICH.suche.text],
    points: UEBER_MICH.suche.punkte.map((text) => ({ text })),
    links: [{ label: 'Kontakt aufnehmen', href: '/kontakt/' }],
  };
  texts.post = {
    title: 'Schreib mir',
    text: [KONTAKT.text],
    links: [
      { label: KONTAKT.mail, href: `mailto:${KONTAKT.mail}` },
      { label: 'Kontaktseite', href: '/kontakt/' },
    ],
  };
  return STATIONS.map(({ id, room }) => ({ id, room, ...texts[id] }));
}

/** `pictures` holds the picture for each project id; entries keep their order. */
export function buildContent(
  entries: readonly ProjectEntry[],
  pictures: Pictures = new Map(),
  articles: HouseArticle[] = []
): HouseContent {
  const items = entries.map((entry): HouseProject => ({
    id: entry.id,
    title: entry.data.title,
    summary: entry.data.summary,
    meinTeil: entry.data.meinTeil,
    zone: entry.data.category,
    objekt: entry.data.objekt ?? 'bildtafel',
    schild: entry.data.schild,
    links: linksOf(entry),
    image: pictures.get(entry.id),
  }));
  const slots = new Map(placeProjects(items).placed.map(({ item, slot }) => [item.id, slot]));
  return {
    greeting: { lines: BEGRUESSUNG.zeilen, text: BEGRUESSUNG.text },
    rooms: ROOMS.map(({ id, title, topic, path, page }) => ({ id, title, topic, path, page })),
    projects: items.map((item) => ({ ...item, slot: slots.get(item.id) })),
    articles,
    stations: buildStations(articles),
  };
}
