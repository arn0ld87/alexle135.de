/** Walls with openings, shared by all rooms. */
import type { SurfaceName } from '../../src/haus/materials';
import type { Kit, Vec3 } from './kit';

export interface Opening {
  span: [number, number];
  y: [number, number];
}

interface Wall {
  chart: string;
  surface: SurfaceName;
  /** Direction the visible side faces. */
  faces: 'N' | 'E' | 'S' | 'W';
  /** Position on the other axis. */
  at: number;
  span: [number, number];
  height: number;
  openings?: Opening[];
}

export function wall(kit: Kit, { chart, surface, faces, at, span, height, openings = [] }: Wall) {
  const piece = ([a, b]: [number, number], [y0, y1]: [number, number]) => {
    if (b - a < 1e-4 || y1 - y0 < 1e-4) return;
    const h: Vec3 = [0, y1 - y0, 0];
    const len = b - a;
    const quads: Record<Wall['faces'], [Vec3, Vec3]> = {
      S: [
        [a, y0, at],
        [len, 0, 0],
      ],
      N: [
        [b, y0, at],
        [-len, 0, 0],
      ],
      E: [
        [at, y0, b],
        [0, 0, -len],
      ],
      W: [
        [at, y0, a],
        [0, 0, len],
      ],
    };
    const [p, u] = quads[faces];
    kit.quad(surface, p, u, h, { chart });
  };
  let from = span[0];
  for (const { span: hole, y } of [...openings].sort((p, q) => p.span[0] - q.span[0])) {
    piece([from, hole[0]], [0, height]);
    piece(hole, [0, y[0]]);
    piece(hole, [y[1], height]);
    from = hole[1];
  }
  piece([from, span[1]], [0, height]);
}

export function floor(
  kit: Kit,
  surface: SurfaceName,
  x: [number, number],
  z: [number, number],
  y = 0,
  options: { chart?: string; across?: boolean } = {}
) {
  kit.quad(surface, [x[0], y, z[1]], [x[1] - x[0], 0, 0], [0, 0, z[0] - z[1]], options);
}

export function ceiling(
  kit: Kit,
  surface: SurfaceName,
  x: [number, number],
  z: [number, number],
  y: number,
  options: { chart?: string } = {}
) {
  kit.quad(surface, [x[0], y, z[0]], [x[1] - x[0], 0, 0], [0, 0, z[1] - z[0]], options);
}
