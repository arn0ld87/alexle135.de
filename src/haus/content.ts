/** Everything the 3D view shows as text or picture. Built once at build time from the collections. */
import type { Room, RoomId } from './plan';
import type { Book } from './shelf';
import type { Slot, Zone } from './slots';

export interface HouseLink {
  label: string;
  href: string;
}

export interface Picture {
  src: string;
  width: number;
  height: number;
}

export interface HouseProject {
  id: string;
  title: string;
  summary: string;
  meinTeil: string;
  zone: Zone;
  /** Model in the workshop, see scripts/haus/objekte.ts. */
  objekt: string;
  /** Short sign on the object, e.g. that a project has ended. */
  schild?: string;
  links: HouseLink[];
  image?: Picture;
  /** Undefined when the benches are full; the project is then listed at the archive cabinet. */
  slot?: Slot;
}

export interface HouseArticle {
  id: string;
  title: string;
  summary: string;
  /** Day of publication as it is shown, empty without a date. */
  date: string;
  minutes: number;
  /** First tag, decides the colour of the book. */
  topic: string;
  image?: Picture;
  /** Undefined when the bookcase is full; the article is then only in the list. */
  book?: Book;
}

/** Text that belongs to a place in stations.ts. */
export interface HouseStation {
  id: string;
  room: RoomId;
  title: string;
  text: string[];
  points?: { label?: string; text: string }[];
  links: HouseLink[];
}

export interface HouseContent {
  greeting: { lines: string[]; text: string };
  rooms: Pick<Room, 'id' | 'title' | 'topic' | 'path' | 'page'>[];
  projects: HouseProject[];
  articles: HouseArticle[];
  stations: HouseStation[];
}

export type Target =
  | { kind: 'project' | 'article' | 'station'; id: string }
  | { kind: 'door'; room: RoomId }
  | { kind: 'archive' }
  | { kind: 'screen' };
