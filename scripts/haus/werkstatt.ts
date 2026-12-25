/** Workshop: three benches for the three project categories around a table. */
import { DOORS, roomById } from '../../src/haus/plan';
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Kit, Vec3 } from './kit';
import { blend, block, loft, rod, roundRect, skin } from './shapes';
import { ceiling, floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('werkstatt').bounds;
const DOOR = DOORS.find((door) => door.room === 'werkstatt')!;
const WINDOW = { span: [-6.1, -1.3] as [number, number], y: [1.42, 2.5] as [number, number] };
const TOP = 0.9;

export function buildWerkstatt(kit: Kit) {
  shell(kit);
  windowStrip(kit);
  // Web: long bench on the north wall
  kit.at([-3.57, 0, Z[0]], 0, () => {
    bench(kit, 6.5, 0.72);
    toolWall(kit, 6.5);
  });
  kit.block([X[0], -0.32], [Z[0], Z[0] + 0.72]);
  // KI: bench below the window
  kit.at([-3.75, 0, Z[1]], 180, () => bench(kit, 5.7, 0.72));
  kit.block([-6.6, -0.9], [Z[1] - 0.72, Z[1]]);
  // Infrastruktur: bench on the far wall, with the big screen above
  kit.at([X[0], 0, 6.25], 90, () => {
    bench(kit, 3.9, 0.72);
    kit.box('black', [2.1, 1.17, 0.05], [0, 1.52, 0.05], { bevel: 0.006 });
    kit.panel('screen', [2.06, 1.1272], [0, 2.105, 0.0765], { tag: 'logo' });
    kit.light('#c9d6e2', 0.35, [0, 2.1, 0.1], [2, 0, 0], [0, 1.05, 0]);
  });
  kit.block([X[0], X[0] + 0.72], [4.3, 8.2]);
  table(kit);
  zone(kit, 'web', [-3.57, 2.86, Z[0] + 0.012], 0);
  zone(kit, 'ki', [-3.7, 2.86, Z[1] - 0.012], 180);
  zone(kit, 'infrastruktur', [X[0] + 0.012, 2.9, 6.25], 90);
  pendant(kit, [-3.57, 2.42, 4.0], 6.2);
  pendant(kit, [-3.7, 2.72, 8.35], 5.4);
  pendant(kit, [-6.62, 3.02, 6.25], 3.6, true, 1.9);
  pendant(kit, [-3.42, 2.6, 6.3], 2.4);
  shelf(kit);
}

function shell(kit: Kit) {
  floor(kit, 'screed', X, Z);
  wall(kit, { chart: 'w-n', surface: 'concrete', faces: 'S', at: Z[0], span: X, height: H });
  wall(kit, { chart: 'w-w', surface: 'concreteDark', faces: 'E', at: X[0], span: Z, height: H });
  wall(kit, {
    chart: 'w-s',
    surface: 'concrete',
    faces: 'N',
    at: Z[1],
    span: X,
    height: H,
    openings: [WINDOW],
  });
  wall(kit, {
    chart: 'w-e',
    surface: 'concrete',
    faces: 'W',
    at: X[1],
    span: Z,
    height: H,
    openings: [{ span: DOOR.span, y: [0, DOOR.height] }],
  });
  ceiling(kit, 'ceiling', X, Z, H);
  for (const x of [-5.4, -3.7, -2]) {
    // steel beams under the slab
    kit.box('steel', [0.14, 0.012, Z[1] - Z[0]], [x, H - 0.2, (Z[0] + Z[1]) / 2]);
    kit.box('steel', [0.012, 0.18, Z[1] - Z[0]], [x, H - 0.19, (Z[0] + Z[1]) / 2]);
  }
}

function windowStrip(kit: Kit) {
  const [x0, x1] = WINDOW.span;
  const [y0, y1] = WINDOW.y;
  const w = x1 - x0;
  const h = y1 - y0;
  const mid = (x0 + x1) / 2;
  const deep = 0.24;
  const z = Z[1];
  kit.quad('steel', [x0, y0, z + deep], [w, 0, 0], [0, 0, -deep]);
  kit.quad('steel', [x0, y1, z], [w, 0, 0], [0, 0, deep]);
  kit.quad('steel', [x0, y0, z + deep], [0, 0, -deep], [0, h, 0]);
  kit.quad('steel', [x1, y0, z], [0, 0, deep], [0, h, 0]);
  for (let i = 0; i <= 5; i++)
    kit.box('steel', [0.035, h, 0.05], [x0 + (w * i) / 5, y0, z + deep - 0.03]);
  for (const y of [y0, y1 - 0.035]) kit.box('steel', [w, 0.035, 0.05], [mid, y, z + deep - 0.03]);
  kit.box('oak', [w + 0.06, 0.03, deep + 0.06], [mid, y0 - 0.012, z + deep / 2 - 0.05], {
    bevel: 0.004,
  });
  // evening outside, painted at runtime
  kit.quad('sky', [mid + 15, -2.5, z + 12], [-30, 0, 0], [0, 11, 0], {
    tag: 'dusk',
    keepUv: true,
  });
  kit.light('#7fa6e0', 1.5, [mid, (y0 + y1) / 2, z + deep - 0.07], [-w, 0, 0], [0, h, 0]);
}

/** Workbench standing against a wall; local frame: x along the wall, +z into the room. */
function bench(kit: Kit, length: number, depth: number) {
  const mid = depth / 2;
  kit.box('oak', [length, 0.05, depth], [0, TOP - 0.05, mid], { bevel: 0.005 });
  kit.box('steel', [length - 0.06, 0.06, 0.03], [0, TOP - 0.11, depth - 0.05]);
  kit.box('steel', [length - 0.06, 0.06, 0.03], [0, TOP - 0.11, 0.05]);
  const bays = Math.round(length / 1.3);
  for (let i = 0; i <= bays; i++) {
    const x = -length / 2 + 0.05 + ((length - 0.1) * i) / bays;
    for (const z of [0.05, depth - 0.05]) kit.box('steel', [0.045, TOP - 0.05, 0.045], [x, 0, z]);
    kit.box('steel', [0.045, 0.04, depth - 0.1], [x, 0.2, mid]);
  }
  kit.box('oak', [length - 0.08, 0.025, depth - 0.08], [0, 0.24, mid], { bevel: 0.003 });
  // crates, folders and drawers under the top; the same pattern for every bench, shifted by length
  const width = (length - 0.1) / bays;
  for (let i = 0; i < bays; i++) {
    const x = -length / 2 + 0.05 + width * (i + 0.5);
    const kind = (i + Math.round(length)) % 3;
    if (kind === 0) crate(kit, [x - 0.24, 0.265, mid], i * 5);
    if (kind === 0) crate(kit, [x + 0.28, 0.265, mid + 0.02], -i * 4);
    if (kind === 1) {
      kit.box('steel', [width - 0.12, 0.42, depth - 0.12], [x, 0.265, mid], { bevel: 0.004 });
      for (let k = 0; k < 3; k++) {
        kit.box('black', [width - 0.15, 0.125, 0.012], [x, 0.28 + k * 0.135, depth - 0.055], {
          bevel: 0.003,
        });
        kit.box('steelLight', [0.16, 0.012, 0.022], [x, 0.345 + k * 0.135, depth - 0.042], {
          bevel: 0.003,
        });
      }
    }
    if (kind === 2)
      for (let k = 0; k < 9; k++) {
        const colours = [
          'petrol',
          'slate',
          'black',
          'greyLight',
          'petrol',
          'slate',
          'rust',
          'slate',
          'black',
        ] as const;
        kit.box(
          colours[k],
          [0.07, 0.31 + (k % 3) * 0.012, 0.27],
          [x - 0.36 + k * 0.085, 0.265, mid + 0.04],
          { bevel: 0.004 }
        );
      }
  }
}

function crate(kit: Kit, at: Vec3, turn: number) {
  kit.at(at, turn, () => {
    const [w, h, d, t] = [0.42, 0.24, 0.34, 0.012];
    kit.box('card', [w, t, d], [0, 0, 0]);
    for (const x of [-1, 1]) kit.box('card', [t, h, d], [(x * (w - t)) / 2, 0, 0]);
    for (const z of [-1, 1]) {
      kit.box('card', [w, h * 0.6, t], [0, 0, (z * (d - t)) / 2]);
      kit.box('card', [w, h * 0.22, t], [0, h * 0.78, (z * (d - t)) / 2]);
    }
    kit.box('grey', [w - 0.06, 0.1, d - 0.06], [0, t, 0], { bevel: 0.02 });
  });
}

/** Steel rail with hand tools above the long bench. */
function toolWall(kit: Kit, length: number) {
  const z = 0.02;
  kit.box('steel', [length - 0.2, 0.74, 0.02], [0, 1.52, z], { bevel: 0.003 });
  for (const y of [1.7, 2.12])
    kit.box('steelLight', [length - 0.3, 0.018, 0.012], [0, y, z + 0.018]);
  const tools: ((x: number) => void)[] = [
    (x) => {
      // claw hammer: ash handle, forged head
      kit.mesh(
        'oak',
        loft(
          (
            [
              [1.735, 0.017, 0.012],
              [1.742, 0.026, 0.019],
              [1.83, 0.029, 0.021],
              [1.9, 0.021, 0.016],
              [2.0, 0.022, 0.015],
              [2.045, 0.021, 0.014],
            ] as const
          ).map(([y, a, b]) =>
            roundRect(a, b, 0.008, 4).map(([p, q]): Vec3 => [x + p, y, z + 0.035 - q])
          )
        )
      );
      kit.mesh(
        'steelLight',
        skin(
          blend(
            0.008,
            block([x, 2.03, z + 0.035], [0.017, 0.015, 0.013], 0.004),
            rod([x + 0.01, 2.03, z + 0.035], [x + 0.043, 2.03, z + 0.035], 0.0085),
            block([x + 0.053, 2.03, z + 0.035], [0.0075, 0.0135, 0.0135], 0.004),
            rod([x - 0.012, 2.032, z + 0.035], [x - 0.04, 2.027, z + 0.035], 0.0095, 0.0068),
            rod([x - 0.04, 2.027, z + 0.035], [x - 0.064, 2.01, z + 0.035], 0.0068, 0.003)
          ),
          [x - 0.072, 2.0, z + 0.016],
          [x + 0.066, 2.052, z + 0.054],
          0.0032
        )
      );
    },
    (x) => {
      // three screwdrivers
      for (let i = 0; i < 3; i++) {
        const s = x + i * 0.055;
        const y = 1.89 + i * 0.012;
        // blade, collar and a waisted handle with a rounded end
        kit.cylinder('steelLight', [0.0024, 0.0028, 0.125], [s, y - 0.123, z + 0.035], {
          segments: 14,
        });
        kit.box('steelLight', [0.0068, 0.012, 0.0012], [s, y - 0.128, z + 0.035]);
        kit.lathe(
          i === 1 ? 'petrol' : 'rust',
          [
            [0, 0],
            [0.0052, 0],
            [0.0062, 0.004],
            [0.0076, 0.012],
            [0.0074, 0.02],
            [0.0104, 0.034],
            [0.0136, 0.056],
            [0.0132, 0.078],
            [0.0118, 0.088],
            [0.0076, 0.0945],
            [0, 0.0965],
          ],
          [s, y, z + 0.035],
          { segments: 20 }
        );
      }
    },
    (x) => {
      // set square
      kit.box('steelLight', [0.022, 0.26, 0.004], [x, 1.76, z + 0.03]);
      kit.box('oak', [0.17, 0.028, 0.014], [x + 0.074, 2.02, z + 0.032], { bevel: 0.003 });
    },
    (x) => {
      // coil of cable
      const ring: Vec3[] = Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return [x + Math.cos(a) * 0.1, 1.95 + Math.sin(a) * 0.12, z + 0.035 + (i % 3) * 0.006];
      });
      for (const r of [0, 0.012, 0.024])
        kit.tube(
          r === 0.012 ? 'petrol' : 'rubber',
          ring.map(([a, b, c]) => [a, b - r, c + r * 0.5]),
          0.006,
          { closed: true, steps: 44 }
        );
    },
    (x) => {
      // combination pliers hanging from their joint
      const y = 1.985;
      const d = z + 0.034;
      for (const s of [-1, 1])
        kit.mesh(
          'petrol',
          skin(
            blend(
              0.006,
              rod([x + s * 0.006, y - 0.03, d], [x + s * 0.023, y - 0.075, d], 0.0062, 0.0072),
              rod([x + s * 0.023, y - 0.075, d], [x + s * 0.021, y - 0.14, d], 0.0072, 0.0064),
              rod([x + s * 0.021, y - 0.14, d], [x + s * 0.027, y - 0.162, d], 0.0064, 0.007)
            ),
            [x + s * 0.02 - 0.03, y - 0.175, d - 0.011],
            [x + s * 0.02 + 0.03, y - 0.02, d + 0.011],
            0.0034
          )
        );
      kit.mesh(
        'steelLight',
        skin(
          blend(
            0.004,
            block([x, y - 0.012, d], [0.0155, 0.014, 0.0055], 0.004),
            rod([x - 0.009, y - 0.02, d], [x - 0.004, y - 0.036, d], 0.0055),
            rod([x + 0.009, y - 0.02, d], [x + 0.004, y - 0.036, d], 0.0055),
            block([x - 0.0062, y + 0.018, d], [0.0055, 0.022, 0.0052], 0.0032),
            block([x + 0.0062, y + 0.018, d], [0.0055, 0.022, 0.0052], 0.0032)
          ),
          [x - 0.022, y - 0.046, d - 0.009],
          [x + 0.022, y + 0.046, d + 0.009],
          0.0024
        )
      );
      kit.cylinder('steel', [0.0062, 0.0056, 0.0016], [x, y - 0.012, d + 0.005], {
        tilt: [90, 0, 0],
        segments: 24,
      });
    },
    (x) => {
      // panel saw with a closed handle and a toothed edge
      const teeth: [number, number][] = [];
      for (let i = 0; i <= 60; i++) teeth.push([0.0 + i * 0.0055, i % 2 ? 0.0035 : 0]);
      kit.extrude('steelLight', [...teeth, [0.33, 0.052], [0.322, 0.06], [0, 0.112]], 0.0011, [
        x,
        1.87,
        z + 0.032,
      ]);
      const grip: [number, number][] = [
        [0.022, 0.004],
        [0.03, 0.05],
        [0.026, 0.1],
        [0.0, 0.122],
        [-0.028, 0.128],
        [-0.05, 0.142],
        [-0.062, 0.13],
        [-0.056, 0.108],
        [-0.07, 0.07],
        [-0.092, 0.03],
        [-0.104, 0.006],
        [-0.092, -0.008],
        [-0.06, 0.002],
        [-0.02, -0.006],
      ];
      const hole: [number, number][] = [
        [-0.03, 0.022],
        [-0.062, 0.024],
        [-0.046, 0.06],
        [-0.034, 0.096],
        [-0.014, 0.092],
        [-0.004, 0.05],
      ];
      const round = (points: [number, number][]) =>
        new CatmullRomCurve3(
          points.map(([a, b]) => new Vector3(a, b, 0)),
          true
        )
          .getSpacedPoints(48)
          .slice(0, -1)
          .map((p): [number, number] => [p.x, p.y]);
      kit.extrude('oak', round(grip), 0.021, [x, 1.87, z + 0.032], {
        bevel: 0.004,
        holes: [round(hole)],
      });
      for (const [a, b] of [
        [0.012, 0.03],
        [0.012, 0.085],
      ])
        kit.cylinder('brass', [0.005, 0.005, 0.0012], [x + a, 1.87 + b, z + 0.0425], {
          tilt: [90, 0, 0],
          segments: 18,
        });
    },
  ];
  const span = length - 0.9;
  for (let i = 0; i < 12; i++) tools[(i * 5) % tools.length](-span / 2 + (span * i) / 11.5);
}

function table(kit: Kit) {
  const [w, d] = [2.7, 1.05];
  kit.at([-3.42, 0, 6.3], 0, () => {
    kit.box('oak', [w, 0.055, d], [0, TOP - 0.055, 0], { bevel: 0.006 });
    kit.box('steel', [w - 0.3, 0.05, d - 0.25], [0, TOP - 0.105, 0]);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box('steel', [0.06, TOP - 0.055, 0.06], [x * (w / 2 - 0.16), 0, z * (d / 2 - 0.14)]);
    for (const x of [-1, 1]) kit.box('steel', [0.05, 0.05, d - 0.3], [x * (w / 2 - 0.16), 0.12, 0]);
    kit.box('steel', [w - 0.32, 0.05, 0.05], [0, 0.12, 0]);
    // small monitor that shows the logo to everyone who comes in
    kit.at([1.13, TOP, -0.05], 82, () => {
      kit.box('black', [0.24, 0.012, 0.18], [0, 0, -0.02], { bevel: 0.004 });
      kit.box('black', [0.05, 0.16, 0.02], [0, 0.01, -0.05], { tilt: [-4, 0, 0] });
      kit.box('black', [0.55, 0.316, 0.024], [0, 0.11, 0], { bevel: 0.005 });
      kit.panel('screen', [0.534, 0.292], [0, 0.27, 0.0126], { tag: 'logo' });
    });
    kit.box('rubber', [0.62, 0.004, 0.42], [-0.5, TOP, -0.22]);
    kit.lathe(
      'white',
      [
        [0, 0.003],
        [0.036, 0.003],
        [0.04, 0.012],
        [0.041, 0.095],
        [0.037, 0.095],
        [0.036, 0.014],
        [0, 0.01],
      ],
      [0.32, TOP, -0.3],
      { segments: 48 }
    );
    kit.tube(
      'white',
      [
        [0.359, TOP + 0.078, -0.3],
        [0.384, TOP + 0.076, -0.3],
        [0.392, TOP + 0.053, -0.3],
        [0.383, TOP + 0.03, -0.3],
        [0.3585, TOP + 0.022, -0.3],
      ],
      0.0052,
      { steps: 28 }
    );
  });
  kit.block([-4.8, -2.04], [5.75, 6.85]);
}

function zone(kit: Kit, name: string, at: Vec3, turn: number) {
  kit.panel('label', [2.4, 0.3], at, { turn, tag: `zone:${name}` });
}

function pendant(kit: Kit, [x, y, z]: Vec3, length: number, across = false, strength = 1) {
  kit.at([x, y, z], across ? 90 : 0, () => {
    kit.box('black', [length, 0.055, 0.07], [0, 0, 0], { bevel: 0.004 });
    kit.quad('lamp', [-length / 2 + 0.02, -0.002, -0.024], [length - 0.04, 0, 0], [0, 0, 0.048]);
    for (const s of [-1, 1])
      kit.cylinder('black', [0.002, 0.002, H - y - 0.055], [s * (length / 2 - 0.2), 0.055, 0], {
        segments: 6,
      });
    kit.light(
      '#ffe2c0',
      (strength * 21) / Math.sqrt(length / 4),
      [0, -0.02, 0],
      [length - 0.04, 0, 0],
      [0, 0, 0.05],
      0.35
    );
  });
}

/** Archive cabinet next to the way in; takes whatever no longer fits on the benches. */
function shelf(kit: Kit) {
  kit.at([X[1], 0, 4.42], -90, () => {
    const [w, h, d] = [0.95, 1.9, 0.42];
    kit.box('steel', [w, h, d], [0, 0, d / 2], { bevel: 0.006 });
    for (const s of [-1, 1]) {
      kit.box('black', [w / 2 - 0.012, h - 0.06, 0.014], [(s * w) / 4, 0.03, d + 0.004], {
        bevel: 0.004,
      });
      kit.box('steelLight', [0.014, 0.24, 0.02], [s * 0.04, 0.9, d + 0.018], { bevel: 0.003 });
    }
    kit.panel('label', [0.36, 0.09], [-0.23, 1.68, d + 0.013], { tag: 'archive' });
  });
  kit.block([X[1] - 0.46, X[1]], [3.94, 4.9]);
}
