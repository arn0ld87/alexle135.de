import type { Save } from '../save/schema.ts';

export type Slot = 'editor' | 'cursor' | 'sound';

export interface Item {
  id: string;
  slot: Slot;
  title: string;
  text: string;
  /** In bytes. Items for 0 belong to everyone. */
  price: number;
}

/** Looks and sounds only. Nothing here makes a task easier. */
export const items: readonly Item[] = [
  { id: 'ice', slot: 'editor', title: 'Eisblau', text: 'Kühl und ruhig, so hat alles angefangen.', price: 0 },
  { id: 'amber', slot: 'editor', title: 'Bernstein', text: 'Wie die Monitore, vor denen schon andere geflucht haben.', price: 120 },
  { id: 'phosphor', slot: 'editor', title: 'Phosphor', text: 'Grün auf dunkel, für lange Nächte im Serverraum.', price: 180 },
  { id: 'lilac', slot: 'editor', title: 'Flieder', text: 'Frühling im Quelltext.', price: 250 },
  { id: 'paper', slot: 'editor', title: 'Papier', text: 'Heller Grund, dunkle Tinte. Gut bei Sonne.', price: 350 },
  { id: 'bar', slot: 'cursor', title: 'Strich', text: 'Schmal und unauffällig.', price: 0 },
  { id: 'block', slot: 'cursor', title: 'Block', text: 'Steht da wie im alten Terminal.', price: 80 },
  { id: 'line', slot: 'cursor', title: 'Unterstrich', text: 'Liegt flach am Boden.', price: 80 },
  { id: 'classic', slot: 'sound', title: 'Standard', text: 'Weich und kurz.', price: 0 },
  { id: 'chip', slot: 'sound', title: 'Spielhalle', text: 'Eckig und laut, wie aus einem alten Modul.', price: 150 },
  { id: 'bell', slot: 'sound', title: 'Glocken', text: 'Hoch und lange nachklingend.', price: 150 },
];

export const owns = (save: Save, item: Item): boolean => item.price === 0 || save.shop.owned.includes(item.id);

/** The item in use. Falls back to the free one if a save names something unknown. */
export function inUse(save: Save, slot: Slot): Item {
  const ofSlot = items.filter((item) => item.slot === slot);
  return ofSlot.find((item) => item.id === save.shop[slot] && owns(save, item)) ?? ofSlot[0]!;
}

export const use = (save: Save, item: Item): Save =>
  owns(save, item) ? { ...save, shop: { ...save.shop, [item.slot]: item.id } } : save;

/** Buys and puts to use. Changes nothing if the bytes do not suffice. */
export function buy(save: Save, item: Item): Save {
  if (owns(save, item) || save.bytes < item.price) return save;
  return use({ ...save, bytes: save.bytes - item.price, shop: { ...save.shop, owned: [...save.shop.owned, item.id] } }, item);
}
