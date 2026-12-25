import { describe, expect, it } from 'vitest';
import { DOORS, roomAt, roomById, roomByPath, ROOMS } from '../plan';
import { Walk } from '../walk';

const hall = roomById('flur').stand;
const workshop = roomById('werkstatt').stand;
const table = { x: [-4.8, -2.04], z: [5.75, 6.85] } as {
  x: [number, number];
  z: [number, number];
};

function furnished() {
  const walk = new Walk();
  walk.addObstacles([table]);
  return walk;
}

describe('Walk', () => {
  it('führt vom Flur durch die offene Tür in die Werkstatt', () => {
    const way = furnished().path(hall, workshop);
    expect(way?.at(-1)).toMatchObject({ x: workshop.x, z: workshop.z });
  });

  it('geht um den Tisch herum statt hindurch', () => {
    const walk = furnished();
    const from = { x: -1.4, z: 6.3 };
    const way = walk.path(from, { x: -5.4, z: 6.3 })!;
    expect(way.length).toBeGreaterThan(1);
    let last = from;
    for (const next of way) {
      for (let t = 0; t <= 1; t += 0.05)
        expect(
          walk.canStand({ x: last.x + (next.x - last.x) * t, z: last.z + (next.z - last.z) * t })
        ).toBe(true);
      last = next;
    }
  });

  it('gleitet an der Wand entlang und verlässt den Raum nicht', () => {
    const walk = furnished();
    const at = walk.move({ x: 2.7, z: 4 }, 0.2, 0.1);
    expect(at).toEqual({ x: 2.7, z: 4.1 });
  });

  it('lässt niemanden in ein Zimmer, das noch geschlossen ist', () => {
    const walk = furnished();
    for (const room of ROOMS.filter(({ open }) => !open)) {
      const { x, z } = room.bounds;
      expect(walk.canStand({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 })).toBe(false);
    }
  });

  it('sieht durch die Tür, aber nicht durch die Wand', () => {
    const walk = furnished();
    expect(walk.sees({ x: 1, z: 6.2 }, { x: -1, z: 6.2 })).toBe(true);
    expect(walk.sees({ x: 1, z: 4 }, { x: -1, z: 4 })).toBe(false);
  });

  it('findet den nächsten freien Punkt neben einem Möbel', () => {
    const near = furnished().nearest({ x: -3.4, z: 6.7 });
    expect(near).not.toBeNull();
    expect(near!.z).toBeGreaterThan(table.z[1]);
    expect(furnished().nearest({ x: 40, z: 40 })).toBeNull();
  });
});

describe('plan', () => {
  it('ordnet Adressen und Orte den Zimmern zu', () => {
    expect(roomByPath('/haus')?.id).toBe('flur');
    expect(roomByPath('/haus/werkstatt/')?.id).toBe('werkstatt');
    expect(roomByPath('/projekte/')).toBeUndefined();
    expect(roomAt(1.5, 5, 'werkstatt')).toBe('flur');
    expect(roomAt(-3, 5, 'flur')).toBe('werkstatt');
  });

  it('behält auf der Schwelle das Zimmer, aus dem man kommt', () => {
    expect(roomAt(-0.1, 6, 'flur')).toBe('flur');
    expect(roomAt(-0.1, 6, 'werkstatt')).toBe('werkstatt');
  });

  it('hat für jedes Zimmer außer dem Flur eine Tür', () => {
    expect(new Set(DOORS.map(({ room }) => room))).toEqual(
      new Set(ROOMS.map(({ id }) => id).filter((id) => id !== 'flur'))
    );
    expect(() => roomById('keller' as never)).toThrow();
  });
});
