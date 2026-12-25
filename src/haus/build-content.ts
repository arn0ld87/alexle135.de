/** Turns collection entries into the content of the 3D house. Runs at build time only. */
import { BEGRUESSUNG } from '../lib/home/begruessung';
import type { HouseContent, HouseLink, HouseProject } from './content';
import { ROOMS } from './plan';
import { placeProjects, type Zone } from './slots';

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

type Picture = HouseProject['image'];

function linksOf({ id, data }: ProjectEntry): HouseLink[] {
  const links: HouseLink[] = [{ label: 'Projekt ansehen', href: `/projekte/${id}/` }];
  if (data.appUrl) links.push({ label: data.appLabel ?? 'Missionen starten', href: data.appUrl });
  if (data.demoUrl) links.push({ label: 'Demo öffnen', href: data.demoUrl });
  if (data.repoUrl) links.push({ label: 'Quellcode', href: data.repoUrl });
  return links;
}

/** `pictures` holds the picture for each entry id; entries keep their order. */
export function buildContent(
  entries: readonly ProjectEntry[],
  pictures: ReadonlyMap<string, NonNullable<Picture>> = new Map()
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
    rooms: ROOMS.map(({ id, title, topic, path, page, open }) => ({
      id,
      title,
      topic,
      path,
      page,
      open,
    })),
    projects: items.map((item) => ({ ...item, slot: slots.get(item.id) })),
  };
}
