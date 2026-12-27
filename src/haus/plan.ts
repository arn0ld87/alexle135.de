/**
 * Floor plan of the fictional 3D house: rooms, doors and the place a visitor lands in each room.
 * Metres, x = east, z = south, y = up. Pure data, shared by the pages, the engine and the bake.
 */

export type RoomId =
  'flur' | 'werkstatt' | 'serverraum' | 'bibliothek' | 'wohnzimmer' | 'briefkasten';

export interface Stand {
  x: number;
  z: number;
  /** Degrees, 0 = north, 90 = west (counter-clockwise from above). */
  yaw: number;
  /** Degrees, positive = up. */
  pitch: number;
}

export interface Room {
  id: RoomId;
  title: string;
  /** What the room holds, in the words of the normal website. */
  topic: string;
  /** Own address inside the house. */
  path: string;
  /** The normal page with the same content; canonical of the room page. */
  page: string;
  bounds: { x: [number, number]; z: [number, number]; h: number };
  stand: Stand;
}

export const EYE = 1.62;

export const ROOMS: readonly Room[] = [
  {
    id: 'flur',
    title: 'Flur',
    topic: 'Begrüßung und Wegweiser',
    path: '/haus/',
    page: '/',
    bounds: { x: [0, 3], z: [0, 9], h: 3 },
    stand: { x: 1.62, z: 8.35, yaw: 4, pitch: -1 },
  },
  {
    id: 'werkstatt',
    title: 'Werkstatt',
    topic: 'Projekte',
    path: '/haus/werkstatt/',
    page: '/projekte/',
    bounds: { x: [-7.2, -0.2], z: [3.4, 9], h: 3.3 },
    stand: { x: -0.75, z: 6.75, yaw: 78, pitch: -5 },
  },
  {
    id: 'serverraum',
    title: 'Serverraum',
    topic: 'Homelab und Infrastruktur',
    path: '/haus/serverraum/',
    page: '/ueber-mich/',
    bounds: { x: [-4.4, -0.2], z: [0, 3.2], h: 3 },
    stand: { x: -0.75, z: 1.72, yaw: 86, pitch: -4 },
  },
  {
    id: 'bibliothek',
    title: 'Bibliothek',
    topic: 'Blog',
    path: '/haus/bibliothek/',
    page: '/blog/',
    bounds: { x: [3.2, 8.2], z: [0, 4.4], h: 3 },
    stand: { x: 4.5, z: 2.2, yaw: -90, pitch: -3 },
  },
  {
    id: 'wohnzimmer',
    title: 'Wohnzimmer',
    topic: 'Über mich',
    path: '/haus/wohnzimmer/',
    page: '/ueber-mich/',
    bounds: { x: [3.2, 9.6], z: [4.6, 9], h: 3 },
    stand: { x: 3.75, z: 7.3, yaw: -78, pitch: -5 },
  },
  {
    id: 'briefkasten',
    title: 'Briefkasten',
    topic: 'Kontakt',
    path: '/haus/briefkasten/',
    page: '/kontakt/',
    bounds: { x: [-0.9, 3.9], z: [9.2, 12.6], h: 3.2 },
    stand: { x: 1.75, z: 11.9, yaw: 0, pitch: -1 },
  },
];

export interface Door {
  room: RoomId;
  /** Wall of the hall the door sits in. */
  side: 'W' | 'E' | 'S';
  /** Extent along the wall (z for W and E, x for S). */
  span: [number, number];
  height: number;
}

export const DOORS: readonly Door[] = [
  { room: 'serverraum', side: 'W', span: [1.2, 2.1], height: 2.2 },
  { room: 'werkstatt', side: 'W', span: [5.4, 7], height: 2.35 },
  { room: 'bibliothek', side: 'E', span: [1.6, 2.6], height: 2.2 },
  { room: 'wohnzimmer', side: 'E', span: [6.2, 7.4], height: 2.2 },
  { room: 'briefkasten', side: 'S', span: [1, 2], height: 2.2 },
];

export function roomById(id: RoomId): Room {
  const room = ROOMS.find((entry) => entry.id === id);
  if (!room) throw new Error(`Unknown room: ${id}`);
  return room;
}

/** Room that belongs to a path of the website, with or without trailing slash. */
export function roomByPath(pathname: string): Room | undefined {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return ROOMS.find((room) => room.path === path);
}

/**
 * Whether anything of a room can be seen from a point in another one. All rooms meet in the hall,
 * so the view has to pass both doors: their angles as seen from the point must overlap.
 */
export function canSeeRoom(p: { x: number; z: number }, from: RoomId, to: RoomId): boolean {
  if (from === to || from === 'flur' || to === 'flur') return true;
  const { x, z } = roomById(from).bounds;
  if (p.x < x[0] || p.x > x[1] || p.z < z[0] || p.z > z[1]) return true;
  const ends = (id: RoomId): [number, number][] => {
    const { side, span } = DOORS.find(({ room }) => room === id)!;
    if (side === 'S') return span.map((at): [number, number] => [at - p.x, 9 - p.z]);
    return span.map((at): [number, number] => [(side === 'W' ? 0 : 3) - p.x, at - p.z]);
  };
  const near = ends(from);
  const middle = [near[0][0] + near[1][0], near[0][1] + near[1][1]];
  const angles = (list: [number, number][]) =>
    list.map(([a, b]) => Math.atan2(middle[0] * b - middle[1] * a, middle[0] * a + middle[1] * b));
  const [a, b] = [angles(near), angles(ends(to))];
  return Math.max(Math.min(...a), Math.min(...b)) <= Math.min(Math.max(...a), Math.max(...b));
}

/**
 * Room a point on the floor belongs to. Points inside a wall opening count for the room the
 * visitor came from, so the address does not flicker on the threshold.
 */
export function roomAt(x: number, z: number, current: RoomId): RoomId {
  for (const room of ROOMS) {
    const { bounds } = room;
    if (x > bounds.x[0] && x < bounds.x[1] && z > bounds.z[0] && z < bounds.z[1]) return room.id;
  }
  return current;
}
