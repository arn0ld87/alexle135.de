/**
 * Shapes a box or a lathe cannot give: lofts through outlines, and bodies described by a distance
 * function that are blended softly into each other (grips, handles, figures). Bake only.
 */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from './kit';

/** Rounded rectangle in the xy plane, counter-clockwise, always with the same number of points. */
export function roundRect(w: number, h: number, r: number, steps = 6): [number, number][] {
  const radius = Math.min(r, w / 2, h / 2);
  const out: [number, number][] = [];
  const corners = [
    [w / 2 - radius, h / 2 - radius],
    [-w / 2 + radius, h / 2 - radius],
    [-w / 2 + radius, -h / 2 + radius],
    [w / 2 - radius, -h / 2 + radius],
  ];
  corners.forEach(([x, y], i) => {
    for (let k = 0; k <= steps; k++) {
      const a = ((i + k / steps) * Math.PI) / 2;
      out.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius]);
    }
  });
  return out;
}

/**
 * Skin over closed rings with equal point counts. Rings run counter-clockwise when seen from the
 * side the loft grows towards. Edges sharper than `crease` degrees stay sharp.
 */
export function loft(
  rings: Vec3[][],
  { start = true, end = true, crease = 32 } = {}
): THREE.BufferGeometry {
  const n = rings[0].length;
  const position: number[] = [];
  const face = (...points: Vec3[]) => points.forEach((p) => position.push(...p));
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const next = (k + 1) % n;
      const [a, b, c, d] = [rings[i][k], rings[i][next], rings[i + 1][next], rings[i + 1][k]];
      face(a, b, c);
      face(a, c, d);
    }
  const cap = (ring: Vec3[], flip: boolean) => {
    const middle = ring
      .reduce<Vec3>((m, p) => [m[0] + p[0], m[1] + p[1], m[2] + p[2]], [0, 0, 0])
      .map((v) => v / n) as Vec3;
    for (let k = 0; k < n; k++) {
      const next = ring[(k + 1) % n];
      if (flip) face(middle, next, ring[k]);
      else face(middle, ring[k], next);
    }
  };
  if (start) cap(rings[0], true);
  if (end) cap(rings[rings.length - 1], false);
  const kept: number[] = [];
  const [u, v, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.length; i += 9) {
    u.fromArray(position, i);
    v.fromArray(position, i + 3).sub(u);
    w.fromArray(position, i + 6).sub(u);
    if (v.cross(w).lengthSq() > 1e-16) kept.push(...position.slice(i, i + 9));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  return toCreasedNormals(geometry, (crease * Math.PI) / 180);
}

/** Loft along z through rounded rectangles: [z, width, height, radius, centre height]. */
export const loftBoxes = (
  sections: [number, number, number, number, number?][],
  options?: Parameters<typeof loft>[1]
): THREE.BufferGeometry =>
  loft(
    sections.map(([z, w, h, r, y = 0]) => roundRect(w, h, r).map(([a, b]): Vec3 => [a, b + y, z])),
    options
  );

/** Upholstery: a box with soft edges whose large sides swell by `puff` metres. */
export function cushion([w, h, d]: Vec3, r: number, puff = 0.02): THREE.BufferGeometry {
  const cuts = (length: number) => Math.max(4, Math.min(14, Math.round(length / 0.07)));
  const geometry = new THREE.BoxGeometry(w, h, d, cuts(w), 4, cuts(d));
  const p = geometry.attributes.position;
  const half = [w / 2, h / 2, d / 2];
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)];
    const core = at.map((c, k) => Math.max(-(half[k] - r), Math.min(half[k] - r, c)));
    v.set(at[0] - core[0], at[1] - core[1], at[2] - core[2]);
    if (v.lengthSq() > 0) v.normalize().multiplyScalar(r);
    const [a, , c] = at.map((value, k) => value / half[k]);
    const swell = puff * (1 - a ** 4) * (1 - c ** 4) * Math.sign(at[1]);
    p.setXYZ(i, core[0] + v.x, core[1] + v.y + swell, core[2] + v.z);
  }
  geometry.deleteAttribute('normal');
  geometry.translate(0, h / 2, 0);
  return toCreasedNormals(geometry.toNonIndexed(), Math.PI / 3);
}

/** Blade or leaf along a curve, visible from both sides: width at every point, fold in metres. */
export function leaf(spine: Vec3[], widths: number[], side: Vec3, fold = 0): THREE.BufferGeometry {
  const position: number[] = [];
  const s = new THREE.Vector3(...side).normalize();
  const rows = spine.map((p, i) => {
    const w = widths[i] / 2;
    const middle: Vec3 = [p[0], p[1] - fold * Math.min(1, w * 30), p[2]];
    return [
      [p[0] - s.x * w, p[1] - s.y * w, p[2] - s.z * w] as Vec3,
      middle,
      [p[0] + s.x * w, p[1] + s.y * w, p[2] + s.z * w] as Vec3,
    ];
  });
  for (let i = 0; i < rows.length - 1; i++)
    for (const k of [0, 1]) {
      const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]];
      for (const t of [
        [a, b, c],
        [a, c, d],
        [a, c, b],
        [a, d, c],
      ])
        if (new Set(t.map((q) => q.join())).size === 3) for (const q of t) position.push(...q);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// ---- distance functions --------------------------------------------------------------------------

export type Sdf = (x: number, y: number, z: number) => number;

export const ellipsoid =
  ([cx, cy, cz]: Vec3, [rx, ry, rz]: Vec3): Sdf =>
  (x, y, z) => {
    const [a, b, c] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const k0 = Math.hypot(a, b, c);
    const k1 = Math.hypot(a / rx, b / ry, c / rz);
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };

/** Rod between two points whose radius changes from `ra` to `rb`. */
export const rod =
  (a: Vec3, b: Vec3, ra: number, rb = ra): Sdf =>
  (x, y, z) => {
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const t = Math.max(
      0,
      Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))
    );
    return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
  };

export const block =
  ([cx, cy, cz]: Vec3, [hx, hy, hz]: Vec3, r: number): Sdf =>
  (x, y, z) => {
    const [a, b, c] = [
      Math.abs(x - cx) - hx + r,
      Math.abs(y - cy) - hy + r,
      Math.abs(z - cz) - hz + r,
    ];
    return (
      Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) +
      Math.min(0, Math.max(a, b, c)) -
      r
    );
  };

/** Union with a fillet of about `k`. */
export const blend =
  (k: number, ...parts: Sdf[]): Sdf =>
  (x, y, z) =>
    parts
      .map((part) => part(x, y, z))
      .reduce((a, b) => {
        const h = Math.max(k - Math.abs(a - b), 0) / k;
        return Math.min(a, b) - (h * h * k) / 4;
      });

export const cut =
  (body: Sdf, tool: Sdf, k = 0.0015): Sdf =>
  (x, y, z) => {
    const [a, b] = [body(x, y, z), -tool(x, y, z)];
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + (h * h * k) / 4;
  };

/** Surface of a distance function as triangles (surface nets), normals from its gradient. */
export function skin(sdf: Sdf, min: Vec3, max: Vec3, cell: number): THREE.BufferGeometry {
  const size = min.map((m, i) => Math.ceil((max[i] - m) / cell) + 2) as Vec3;
  const [nx, ny, nz] = size;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const value = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        value[at(i, j, k)] = sdf(
          min[0] + (i - 0.5) * cell,
          min[1] + (j - 0.5) * cell,
          min[2] + (k - 0.5) * cell
        );
  const vertex = new Int32Array(nx * ny * nz).fill(-1);
  const position: number[] = [];
  const normal: number[] = [];
  const e = cell * 0.35;
  const slope = (x: number, y: number, z: number): Vec3 => {
    const g: Vec3 = [
      sdf(x + e, y, z) - sdf(x - e, y, z),
      sdf(x, y + e, z) - sdf(x, y - e, z),
      sdf(x, y, z + e) - sdf(x, y, z - e),
    ];
    const l = Math.hypot(...g) || 1;
    return [g[0] / l, g[1] / l, g[2] / l];
  };
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const sum = [0, 0, 0];
        let hits = 0;
        const corner = (c: number) => value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
        for (let c = 0; c < 8; c++)
          for (let axis = 0; axis < 3; axis++) {
            const bit = 1 << axis;
            if (c & bit) continue;
            const [a, b] = [corner(c), corner(c | bit)];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            for (let d = 0; d < 3; d++) sum[d] += ((c >> d) & 1) + (d === axis ? t : 0);
            hits++;
          }
        if (!hits) continue;
        const p: Vec3 = [
          min[0] + (i - 0.5 + sum[0] / hits) * cell,
          min[1] + (j - 0.5 + sum[1] / hits) * cell,
          min[2] + (k - 0.5 + sum[2] / hits) * cell,
        ];
        for (let round = 0; round < 2; round++) {
          const n = slope(...p);
          const d = Math.max(-cell, Math.min(cell, sdf(...p)));
          for (let c = 0; c < 3; c++) p[c] -= n[c] * d;
        }
        vertex[at(i, j, k)] = position.length / 3;
        position.push(...p);
        normal.push(...slope(...p));
      }
  const index: number[] = [];
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = at(i, j, k);
        for (let axis = 0; axis < 3; axis++) {
          const [a, b] = [value[here], value[here + step[axis]]];
          if (a < 0 === b < 0) continue;
          const [u, v] = [step[(axis + 1) % 3], step[(axis + 2) % 3]];
          const quad = [here, here - u, here - u - v, here - v].map((q) => vertex[q]);
          if (a >= 0) quad.reverse();
          index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        }
      }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}
