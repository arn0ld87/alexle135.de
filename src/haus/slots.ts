/**
 * Which project stands where in the workshop. Pure functions: a new project entry gets a free place
 * in the zone of its category without touching the 3D code. Zones that run full spill over to the
 * table in the middle; whatever does not fit there is listed at the archive cabinet.
 */

export type Zone = 'Web' | 'Infrastruktur' | 'KI';

export interface Slot {
  id: string;
  zone: Zone | 'Tisch';
  /** Top surface the object stands on: centre, and the direction a visitor looks at it from. */
  x: number;
  y: number;
  z: number;
  /** Degrees; 0 = object faces south. */
  turn: number;
}

const BENCH = 0.9;

const row = (
  zone: Slot['zone'],
  count: number,
  place: (index: number) => Omit<Slot, 'id' | 'zone'>
): Slot[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${zone.toLowerCase()}-${index + 1}`,
    zone,
    ...place(index),
  }));

/** Places are filled from the first to the last, so the first ones are the best seen. */
const CENTRE_OUT_8 = [3, 4, 2, 5, 1, 6, 0, 7];
const CENTRE_OUT_7 = [3, 2, 4, 1, 5, 0, 6];
const CENTRE_OUT_5 = [1, 3, 0, 4, 2];

export const SLOTS: readonly Slot[] = [
  ...row('Web', 8, (i) => ({ x: -6.3 + CENTRE_OUT_8[i] * 0.78, y: BENCH, z: 3.76, turn: 0 })),
  ...row('KI', 7, (i) => ({ x: -1.35 - CENTRE_OUT_7[i] * 0.8, y: BENCH, z: 8.64, turn: 180 })),
  ...row('Infrastruktur', 5, (i) => ({
    x: -6.84,
    y: BENCH,
    z: 4.75 + CENTRE_OUT_5[i] * 0.75,
    turn: 90,
  })),
  ...row('Tisch', 4, (i) => ({ x: -4.48 + i * 0.6, y: BENCH, z: 6.38, turn: 0 })),
];

export interface Placed<T> {
  slot: Slot;
  item: T;
}

export function placeProjects<T extends { zone: Zone }>(
  items: readonly T[],
  slots: readonly Slot[] = SLOTS
): { placed: Placed<T>[]; archive: T[] } {
  const free = new Map<Slot['zone'], Slot[]>();
  for (const slot of slots) free.set(slot.zone, [...(free.get(slot.zone) ?? []), slot]);
  const placed: Placed<T>[] = [];
  const archive: T[] = [];
  for (const item of items) {
    const slot = free.get(item.zone)?.shift() ?? free.get('Tisch')?.shift();
    if (slot) placed.push({ slot, item });
    else archive.push(item);
  }
  return { placed, archive };
}
