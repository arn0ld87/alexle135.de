/**
 * Which article stands where in the library. Pure functions: a new article moves in at the front
 * and the others move up, without touching the 3D code. Books are as thick as they take to read.
 */
import type { Place } from './stations';

/** Bookcase on the east wall of the library, seen from the west; built by scripts/haus/bibliothek.ts. */
export const SHELF = {
  /** Front edge of the boards. */
  x: 7.86,
  depth: 0.34,
  /** Left end as seen by a visitor. */
  z: 0.545,
  bays: 4,
  bay: 0.82,
  board: 0.025,
  /** Top of the board every row stands on; the newest articles are at eye level. */
  rows: [1.6, 1.22, 0.84],
  clear: 0.355,
} as const;

/** Compartments in reading order: from left to right, then down. */
export const COMPARTMENTS = SHELF.rows.flatMap((y, row) =>
  Array.from({ length: SHELF.bays }, (_, bay) => ({
    id: `fach-${row + 1}-${bay + 1}`,
    y,
    /** Left inner edge. */
    z: SHELF.z + bay * SHELF.bay + SHELF.board / 2,
    width: SHELF.bay - SHELF.board,
  }))
);

export interface Book {
  /** Index of the compartment. */
  compartment: number;
  /** Shown with its cover instead of its spine. */
  open: boolean;
  thick: number;
  tall: number;
  place: Place;
}

const COVER = 0.2;
const EDGE = 0.03;
const GAP = 0.0015;
const SPACE = 0.035;
export const BOOK_DEPTH = 0.17;

export const thickness = (minutes: number): number =>
  Math.min(0.062, Math.max(0.03, 0.026 + minutes * 0.0026));

/** Repeatable number between 0 and 1 from a text. */
export function chance(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  hash ^= hash >>> 15;
  return ((Math.imul(hash, 0x85ebca6b) >>> 0) % 10007) / 10007;
}

/** Places in the order of `items`; undefined for those that find no room any more. */
export function placeBooks(
  items: readonly { id: string; minutes: number }[]
): (Book | undefined)[] {
  const books: Book[] = [];
  COMPARTMENTS.forEach(({ y, z, width }, compartment) => {
    // even share of what is left, as long as it fits
    const share = Math.ceil((items.length - books.length) / (COMPARTMENTS.length - compartment));
    let at = EDGE;
    for (let k = 0; k < share; k++) {
      const { id, minutes } = items[books.length];
      const thick = thickness(minutes);
      const right = width - EDGE - COVER;
      // covers at both ends hold the row together
      const last = k > 0 && k === share - 1 && at + SPACE <= right;
      if (last) at = right;
      const open = k === 0 || last;
      const wide = open ? COVER : thick;
      if (at + wide > width - EDGE) break;
      const tall = open ? 0.285 : 0.235 + chance(id) * 0.06;
      const place: Place = {
        x: SHELF.x + 0.045,
        y,
        z: z + at + wide / 2,
        turn: -90,
        w: wide,
        h: tall,
        front: 0.01,
      };
      books.push({ compartment, open, thick, tall, place });
      at += wide + (open ? SPACE : GAP);
    }
  });
  return items.map((_, i) => books[i]);
}
