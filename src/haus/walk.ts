/**
 * Where a visitor can go: free floor of the rooms, sliding along obstacles and finding a way
 * to a point. Plain arithmetic on axis-aligned rectangles, no physics engine.
 */
import type { Obstacle } from './house-file';
import { DOORS, ROOMS } from './plan';

export interface Point {
  x: number;
  z: number;
}

const RADIUS = 0.28;
const WALL = 0.2;
const CELL = 0.14;

type Rect = Obstacle;
const inside = ({ x, z }: Rect, p: Point): boolean =>
  p.x >= x[0] && p.x <= x[1] && p.z >= z[0] && p.z <= z[1];

export class Walk {
  /** Rectangles the centre of a visitor may be in. */
  private readonly free: Rect[];
  /** Rectangles it may not be in. */
  private readonly blocked: Rect[] = [];
  /** Rooms and door openings without any margin, for lines of sight. */
  private readonly open: Rect[];

  constructor() {
    const passages = DOORS.map(({ side, span }) => {
      const wall: Record<typeof side, [number, number]> = {
        W: [-WALL, 0],
        E: [3, 3 + WALL],
        S: [9, 9 + WALL],
      };
      return side === 'S' ? { x: span, z: wall.S, side } : { x: wall[side], z: span, side };
    });
    this.open = [...ROOMS.map(({ bounds }) => bounds), ...passages];
    const grow = ([a, b]: [number, number], by: number): [number, number] => [a - by, b + by];
    this.free = [
      ...ROOMS.map(({ bounds: { x, z } }): Rect => ({ x: grow(x, -RADIUS), z: grow(z, -RADIUS) })),
      ...passages.map(({ x, z, side }): Rect => {
        const along = side === 'S' ? -RADIUS : RADIUS;
        return { x: grow(x, along), z: grow(z, -along) };
      }),
    ];
  }

  addObstacles(obstacles: readonly Obstacle[]): void {
    for (const { x, z } of obstacles)
      this.blocked.push({
        x: [x[0] - RADIUS, x[1] + RADIUS],
        z: [z[0] - RADIUS, z[1] + RADIUS],
      });
  }

  canStand(p: Point): boolean {
    return this.free.some((rect) => inside(rect, p)) && !this.blocked.some((r) => inside(r, p));
  }

  /** Move by a step; along a wall only the free direction counts. */
  move(from: Point, dx: number, dz: number): Point {
    if (!this.canStand(from)) {
      // after a close look the eye may be above a piece of furniture: step back first
      const out = this.nearest(from);
      if (!out) return from;
      const share = Math.min(1, Math.hypot(dx, dz) / Math.hypot(out.x - from.x, out.z - from.z));
      return { x: from.x + (out.x - from.x) * share, z: from.z + (out.z - from.z) * share };
    }
    const both = { x: from.x + dx, z: from.z + dz };
    if (this.canStand(both)) return both;
    const alongX = { x: from.x + dx, z: from.z };
    if (this.canStand(alongX)) return alongX;
    const alongZ = { x: from.x, z: from.z + dz };
    return this.canStand(alongZ) ? alongZ : from;
  }

  /** True when no wall stands between two points; furniture does not count. */
  sees(from: Point, to: Point): boolean {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.05);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      const p = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
      if (!this.open.some((rect) => inside(rect, p))) return false;
    }
    return true;
  }

  private straight(a: Point, b: Point): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.06);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!this.canStand({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
    }
    return true;
  }

  /** Nearest point a visitor can stand on, or null if there is none within `reach` metres. */
  nearest(p: Point, reach = 1.1): Point | null {
    if (this.canStand(p)) return p;
    for (let r = 0.08; r <= reach; r += 0.08)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
        if (this.canStand(q)) return q;
      }
    return null;
  }

  /** Way points from one place to another without the start, or null. A* on a grid, then shortened. */
  path(from: Point, goal: Point): Point[] | null {
    const start = this.nearest(from);
    const end = this.nearest(goal);
    if (!start || !end) return null;
    if (this.straight(start, end)) return [end];
    const key = (i: number, j: number) => `${i},${j}`;
    const at = (i: number, j: number): Point => ({ x: start.x + i * CELL, z: start.z + j * CELL });
    const rest = (p: Point) => Math.hypot(p.x - end.x, p.z - end.z);
    const open = [{ i: 0, j: 0, score: rest(start) }];
    const cost = new Map([[key(0, 0), 0]]);
    const previous = new Map<string, [number, number]>();
    const done = new Set<string>();
    while (open.length) {
      let best = 0;
      for (let k = 1; k < open.length; k++) if (open[k].score < open[best].score) best = k;
      const { i, j } = open.splice(best, 1)[0];
      const here = key(i, j);
      if (done.has(here)) continue;
      done.add(here);
      if (rest(at(i, j)) < CELL) {
        const points = [end];
        let step: [number, number] | undefined = [i, j];
        while (step) {
          points.unshift(at(...step));
          step = previous.get(key(...step));
        }
        return this.shorten(points);
      }
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const next = at(i + di, j + dj);
          if (!this.canStand(next)) continue;
          if (di && dj && !(this.canStand(at(i + di, j)) && this.canStand(at(i, j + dj)))) continue;
          const c = cost.get(here)! + Math.hypot(di, dj) * CELL;
          const k = key(i + di, j + dj);
          if (c >= (cost.get(k) ?? Infinity)) continue;
          cost.set(k, c);
          previous.set(k, [i, j]);
          open.push({ i: i + di, j: j + dj, score: c + rest(next) });
        }
    }
    return null;
  }

  private shorten(points: Point[]): Point[] {
    const out: Point[] = [];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      while (j > i + 1 && !this.straight(points[i], points[j])) j--;
      out.push(points[j]);
      i = j;
    }
    return out;
  }
}
