/** Everything the 3D view shows as text or picture. Built once at build time from the collections. */
import type { Room, RoomId } from './plan';
import type { Slot, Zone } from './slots';

export interface HouseLink {
  label: string;
  href: string;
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
  image?: { src: string; width: number; height: number };
  /** Undefined when the benches are full; the project is then listed at the archive cabinet. */
  slot?: Slot;
}

export interface HouseContent {
  greeting: { lines: string[]; text: string };
  rooms: Pick<Room, 'id' | 'title' | 'topic' | 'path' | 'page' | 'open'>[];
  projects: HouseProject[];
}

export type Target =
  | { kind: 'project'; id: string }
  | { kind: 'door'; room: RoomId }
  | { kind: 'archive' }
  | { kind: 'screen' };
