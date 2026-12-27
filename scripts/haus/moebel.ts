/** Furniture and fittings that appear in more than one room. */
import * as THREE from 'three';
import type { SurfaceName } from '../../src/haus/materials';
import type { Kit, Vec3 } from './kit';
import { cushion, leaf } from './shapes';

/** Small deterministic random numbers, so that every bake gives the same house. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Window in a wall that faces the frame of the kit; `at` is the middle of its lower edge. */
export function window(
  kit: Kit,
  [w, h]: [number, number],
  { panes = 3, deep = 0.24, sill = true, glow = 0.85 } = {}
) {
  // local frame: x along the wall, +z into the room, the wall plane at z = 0
  kit.quad('steel', [-w / 2, 0, 0], [w, 0, 0], [0, 0, -deep]);
  kit.quad('steel', [-w / 2, h, -deep], [w, 0, 0], [0, 0, deep]);
  kit.quad('steel', [-w / 2, 0, 0], [0, 0, -deep], [0, h, 0]);
  kit.quad('steel', [w / 2, 0, -deep], [0, 0, deep], [0, h, 0]);
  for (let i = 0; i <= panes; i++)
    kit.box('steel', [0.045, h, 0.055], [-w / 2 + (w * i) / panes, 0, -deep + 0.03], {
      bevel: 0.003,
    });
  for (const y of [0, h - 0.045])
    kit.box('steel', [w, 0.045, 0.055], [0, y, -deep + 0.03], { bevel: 0.003 });
  // handle on the middle sash
  kit.box('steelLight', [0.012, 0.13, 0.012], [-w / 2 + w / panes, h * 0.42, -deep + 0.075], {
    bevel: 0.004,
  });
  if (sill)
    kit.box('oak', [w + 0.06, 0.03, deep + 0.05], [0, -0.012, -deep / 2 + 0.05], { bevel: 0.004 });
  kit.light('#93b1dc', glow, [0, h / 2, -deep + 0.07], [w, 0, 0], [0, h, 0]);
}

/** Curtain in even folds hanging from a rail, `at` is the middle of its lower edge. */
export function curtain(kit: Kit, surface: SurfaceName, [w, h]: [number, number], at: Vec3) {
  const steps = Math.round(w / 0.012);
  const line = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const t = i / steps;
    return [(t - 0.5) * w, 0.032 * Math.sin(t * w * 52) + 0.007 * Math.sin(t * w * 19)];
  });
  kit.at(at, 0, () => {
    const outline = [
      ...line,
      ...[...line].reverse().map(([x, z]): [number, number] => [x, z + 0.003]),
    ];
    kit.extrude(surface, outline, h, [0, h / 2, 0], { tilt: [90, 0, 0] });
  });
}

/** Floor lamp with a drum shade. */
export function floorLamp(kit: Kit, at: Vec3, strength = 1) {
  kit.at(at, 0, () => {
    kit.lathe(
      'black',
      [
        [0, 0],
        [0.145, 0],
        [0.147, 0.004],
        [0.14, 0.013],
        [0.02, 0.018],
        [0, 0.018],
      ],
      [0, 0, 0],
      { segments: 44 }
    );
    kit.cylinder('black', [0.0085, 0.0085, 1.42], [0, 0.016, 0], { segments: 16 });
    kit.lathe(
      'brass',
      [
        [0.0085, 0],
        [0.013, 0.004],
        [0.013, 0.03],
        [0.0085, 0.034],
      ],
      [0, 1.16, 0],
      { segments: 24 }
    );
    const [r0, r1, h, y] = [0.21, 0.185, 0.27, 1.28];
    kit.lathe(
      'shade',
      [
        [r0, 0],
        [r1, h],
      ],
      [0, y, 0],
      { segments: 48 }
    );
    kit.lathe(
      'lamp',
      [
        [r1 - 0.003, h],
        [r0 - 0.003, 0],
      ],
      [0, y, 0],
      { segments: 48 }
    );
    for (let i = 0; i < 3; i++)
      kit.box(
        'black',
        [r1 - 0.002, 0.003, 0.003],
        [
          ((r1 - 0.002) / 2) * Math.cos((i * 2 * Math.PI) / 3),
          y + h - 0.03,
          (-(r1 - 0.002) / 2) * Math.sin((i * 2 * Math.PI) / 3),
        ],
        { turn: i * 120 }
      );
    kit.light('#ffcf98', 7 * strength, [0, y - 0.003, 0], [0.33, 0, 0], [0, 0, 0.33], 0.2);
    kit.light('#ffcf98', 5 * strength, [0, y + h + 0.003, 0], [0, 0, 0.3], [0.3, 0, 0], 0.2);
  });
}

/** Pendant lamp: turned metal shade on a cable from the ceiling. */
export function pendantShade(kit: Kit, [x, y, z]: Vec3, ceiling: number, r = 0.2, strength = 1) {
  kit.at([x, y, z], 0, () => {
    kit.lathe(
      'black',
      [
        [r, 0],
        [r * 0.97, 0.03],
        [r * 0.72, 0.105],
        [r * 0.3, 0.16],
        [0.024, 0.175],
        [0.02, 0.22],
        [0, 0.22],
      ],
      [0, 0, 0],
      { segments: 52 }
    );
    kit.lathe(
      'white',
      [
        [0.02, 0.166],
        [r * 0.29, 0.155],
        [r * 0.7, 0.1],
        [r * 0.95, 0.028],
        [r * 0.985, 0],
      ],
      [0, 0, 0],
      { segments: 52 }
    );
    kit.lathe(
      'lamp',
      [
        [0, 0.045],
        [0.022, 0.05],
        [0.032, 0.075],
        [0.026, 0.105],
        [0.014, 0.135],
        [0, 0.14],
      ],
      [0, 0, 0],
      { segments: 24 }
    );
    kit.cylinder('black', [0.0028, 0.0028, ceiling - y - 0.22], [0, 0.22, 0], { segments: 8 });
    kit.lathe(
      'black',
      [
        [0.05, 0],
        [0.05, 0.02],
        [0.044, 0.026],
      ],
      [0, ceiling - y - 0.026, 0],
      { segments: 32 }
    );
    kit.light('#ffd9ae', 26 * strength, [0, 0.028, 0], [r * 1.1, 0, 0], [0, 0, r * 1.1], 0.5);
  });
}

/** Armchair with a wooden frame, 0.76 m wide, open towards +z. */
export function armchair(kit: Kit, at: Vec3, turn: number, fabric: SurfaceName) {
  kit.at(at, turn, () => {
    for (const s of [-1, 1]) {
      const x = s * 0.35;
      kit.box('oak', [0.036, 0.58, 0.04], [x, 0, 0.3], { bevel: 0.007 });
      kit.box('oak', [0.036, 0.52, 0.04], [x, 0, -0.33], { tilt: [-9, 0, 0], bevel: 0.007 });
      kit.box('oak', [0.052, 0.024, 0.72], [x, 0.565, -0.01], { tilt: [2.2, 0, 0], bevel: 0.01 });
      kit.box('oak', [0.026, 0.055, 0.62], [x, 0.27, -0.01], { bevel: 0.006 });
    }
    for (const z of [0.29, -0.3])
      kit.box('oak', [0.68, 0.055, 0.026], [0, 0.27, z], { bevel: 0.006 });
    for (let i = 0; i < 6; i++)
      kit.box('black', [0.65, 0.004, 0.05], [0, 0.318, -0.24 + i * 0.095]);
    kit.mesh(fabric, cushion([0.62, 0.15, 0.64], 0.045, 0.026), [0, 0.32, 0.015]);
    kit.tipped([0, 0.4, -0.29], [-17, 0, 0], () => {
      for (const y of [0.05, 0.27, 0.49])
        kit.box('oak', [0.68, 0.045, 0.02], [0, y, -0.045], { bevel: 0.006 });
      kit.mesh(fabric, cushion([0.62, 0.14, 0.6], 0.045, 0.024), [0, 0.33, -0.025], {
        tilt: [90, 0, 0],
      });
    });
  });
}

/** House plant with large leaves on arching stems. */
export function plant(kit: Kit, at: Vec3, { height = 1, leaves = 15, seed = 7, pot = 0.15 } = {}) {
  const random = dice(seed);
  kit.at(at, 0, () => {
    const h = pot * 1.75;
    kit.lathe(
      'slate',
      [
        [0, 0],
        [pot * 0.74, 0],
        [pot * 0.78, 0.01],
        [pot, h],
        [pot * 0.93, h],
        [pot * 0.9, h - 0.04],
        [0, h - 0.04],
      ],
      [0, 0, 0],
      { segments: 44 }
    );
    kit.lathe(
      'rubber',
      [
        [pot * 0.91, 0],
        [0, 0.012],
      ],
      [0, h - 0.042, 0],
      { segments: 30 }
    );
    for (let i = 0; i < leaves; i++) {
      const a = i * 2.39996 + random() * 0.5;
      const t = i / leaves;
      const rise = height * (0.95 - t * 0.55) * (0.88 + random() * 0.2);
      const reach = height * (0.12 + t * 0.32) * (0.85 + random() * 0.3);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const point = (r: number, y: number): Vec3 => [c * r, h - 0.04 + y, s * r];
      const tip = point(reach, rise);
      kit.tube(
        'leaf',
        [point(0.012, 0), point(reach * 0.22, rise * 0.5), point(reach * 0.62, rise * 0.9), tip],
        0.0036,
        { steps: 12 }
      );
      const long = height * (0.25 + random() * 0.1);
      const spine = Array.from({ length: 9 }, (_, k): Vec3 => {
        const u = k / 8;
        return [
          tip[0] + c * long * u * 0.92,
          tip[1] + long * (0.18 * u - 0.72 * u * u),
          tip[2] + s * long * u * 0.92,
        ];
      });
      const widths = spine.map(
        (_, k) => long * 0.62 * Math.sin(Math.PI * Math.min(1, 0.1 + (k / 8) * 0.9) ** 0.72)
      );
      widths[8] = 0;
      kit.mesh('leaf', leaf(spine, widths, [-s, 0, c], 0.012));
    }
  });
}

/** Rug with a border. */
export function rug(
  kit: Kit,
  [w, d]: [number, number],
  at: Vec3,
  surface: SurfaceName,
  border: SurfaceName
) {
  kit.box(border, [w, 0.009, d], at, { bevel: 0.004 });
  kit.box(surface, [w - 0.12, 0.0105, d - 0.12], at, { bevel: 0.004 });
}

/**
 * Evening sky behind a window, seen from the room only; see `duskTexture` in stage.ts. With `wings`
 * it folds back towards the house, so that a slanting look out of the window meets it as well.
 */
export function outside(
  kit: Kit,
  centre: Vec3,
  width: number,
  height: number,
  turn: number,
  wings = 0
) {
  const wall = (from: number, length: number, at: Vec3, angle: number) => {
    const geometry = new THREE.PlaneGeometry(length, height).translate(length / 2, height / 2, 0);
    const uv = geometry.attributes.uv;
    // the picture covers 30 m and is mirrored beyond
    for (let i = 0; i < uv.count; i++) uv.setX(i, (from + uv.getX(i) * length) / 30);
    kit.mesh('sky', geometry, at, { turn: angle, tag: 'dusk', keepUv: true });
  };
  kit.at(centre, turn, () => {
    wall(0, width, [-width / 2, 0, 0], 0);
    if (!wings) return;
    wall(-wings, wings, [-width / 2, 0, wings], 90);
    wall(width, wings, [width / 2, 0, 0], -90);
    kit.quad('sky', [-width / 2, 0.8, wings], [width, 0, 0], [0, 0, -wings], { tag: 'meadow' });
  });
}
