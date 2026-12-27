import { describe, expect, it } from 'vitest';
import { roomById } from '../plan';
import { placeProjects, SLOTS, type Zone } from '../slots';

const items = (zone: Zone, count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `${zone}-${i}`, zone }));

describe('placeProjects', () => {
  it('stellt jedes Projekt in die Zone seiner Kategorie', () => {
    const { placed, archive } = placeProjects([...items('Web', 3), ...items('KI', 2)]);
    expect(archive).toEqual([]);
    for (const { slot, item } of placed) expect(slot.zone).toBe(item.zone);
  });

  it('gibt einem neuen Projekt einen freien Platz, ohne die übrigen zu verschieben', () => {
    const before = placeProjects(items('Web', 4)).placed;
    const after = placeProjects(items('Web', 5)).placed;
    expect(after.slice(0, 4)).toEqual(before);
    expect(after).toHaveLength(5);
  });

  it('weicht bei voller Zone auf den Tisch aus und danach ins Archiv', () => {
    const bench = SLOTS.filter(({ zone }) => zone === 'Infrastruktur').length;
    const table = SLOTS.filter(({ zone }) => zone === 'Tisch').length;
    const { placed, archive } = placeProjects(items('Infrastruktur', bench + table + 2));
    expect(placed.filter(({ slot }) => slot.zone === 'Tisch')).toHaveLength(table);
    expect(archive.map(({ id }) => id)).toEqual([
      `Infrastruktur-${bench + table}`,
      `Infrastruktur-${bench + table + 1}`,
    ]);
  });

  it('hat eindeutige Plätze innerhalb der Werkstatt, die sich nicht berühren', () => {
    const { x, z } = roomById('werkstatt').bounds;
    expect(new Set(SLOTS.map(({ id }) => id)).size).toBe(SLOTS.length);
    SLOTS.forEach((a, i) => {
      expect(a.x > x[0] && a.x < x[1] && a.z > z[0] && a.z < z[1]).toBe(true);
      for (const b of SLOTS.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.55);
    });
  });
});
