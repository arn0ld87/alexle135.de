/**
 * Things in the rooms one can look at closely. Pure data: where they stand, how large they are and
 * which way they face. What they say comes from build-content.ts, their models from scripts/haus/.
 */
import type { RoomId } from './plan';

/** Something to look at: middle of its underside, the direction it faces and its size. */
export interface Place {
  x: number;
  y: number;
  z: number;
  /** Degrees; 0 = faces south, 90 = faces east. */
  turn: number;
  w: number;
  h: number;
  /** How far it reaches towards the visitor. */
  front: number;
  /** Metres the eye rises per metre of distance; high for things that lie flat. */
  rise?: number;
}

export interface StationPlace {
  id: string;
  room: RoomId;
  place: Place;
  /** Reaches this far behind `place`, only for pointing at it. */
  depth: number;
}

/** Front of the devices in the rack, see scripts/haus/serverraum.ts. */
export const RACK = { x: -3.53, z: 1.66, base: 0.1, unit: 0.04445 };
/** Underside of a rack unit, counted from 1 at the bottom. */
export const rackUnit = (n: number): number => RACK.base + (n - 1) * RACK.unit;

const inRack = (id: string, from: number, units: number): StationPlace => ({
  id,
  room: 'serverraum',
  place: {
    x: RACK.x,
    y: rackUnit(from),
    z: RACK.z,
    turn: 90,
    w: 0.5,
    h: units * RACK.unit,
    front: 0.05,
  },
  depth: 0.3,
});

export const STATIONS: readonly StationPlace[] = [
  inRack('tailnet', 33, 4),
  inRack('dns', 27, 4),
  inRack('vps', 23, 2),
  inRack('proxmox', 16, 5),
  {
    id: 'rechner',
    room: 'serverraum',
    place: { x: -2.05, y: 0.74, z: 0.36, turn: 0, w: 1.42, h: 0.56, front: 0.3 },
    depth: 0.34,
  },
  {
    id: 'ich',
    room: 'wohnzimmer',
    place: { x: 9.57, y: 1.06, z: 5.42, turn: -90, w: 0.72, h: 1.02, front: 0.02 },
    depth: 0.04,
  },
  {
    id: 'weg',
    room: 'wohnzimmer',
    place: { x: 5.72, y: 0.4, z: 6.52, turn: 0, w: 0.52, h: 0.04, front: 0.2, rise: 1.7 },
    depth: 0.2,
  },
  {
    id: 'grundsaetze',
    room: 'wohnzimmer',
    place: { x: 5.7, y: 1.32, z: 4.64, turn: 0, w: 1.86, h: 0.76, front: 0 },
    depth: 0.05,
  },
  {
    id: 'suche',
    room: 'wohnzimmer',
    place: { x: 9.33, y: 0.56, z: 6.42, turn: -90, w: 0.4, h: 0.04, front: 0.16, rise: 1.5 },
    depth: 0.16,
  },
  {
    id: 'post',
    room: 'briefkasten',
    place: { x: 2.86, y: 1.0, z: 9.26, turn: 0, w: 0.46, h: 0.52, front: 0.13 },
    depth: 0.06,
  },
];

/** Corner points of the box a visitor can point at. */
export function boxOf({ place, depth }: Pick<StationPlace, 'place' | 'depth'>): {
  min: [number, number, number];
  max: [number, number, number];
} {
  const { x, y, z, turn, w, h, front } = place;
  const a = (turn * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const corners = [-w / 2, w / 2].flatMap((u) =>
    [-depth, front].map((v) => [x + u * c + v * s, z - u * s + v * c])
  );
  const xs = corners.map(([p]) => p);
  const zs = corners.map(([, p]) => p);
  return {
    min: [Math.min(...xs), y, Math.min(...zs)],
    max: [Math.max(...xs), y + h, Math.max(...zs)],
  };
}
