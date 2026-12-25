/** In front of the house: door, letterbox, canopy and a walled forecourt at dusk. */
import { DOORS, roomById } from '../../src/haus/plan';
import { STATIONS } from '../../src/haus/stations';
import type { Kit, Vec3 } from './kit';
import { dice, outside } from './moebel';
import { leaf, roundRect } from './shapes';
import { floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('briefkasten').bounds;
const DOOR = DOORS.find((door) => door.room === 'briefkasten')!;
const GATE: [number, number] = [0.95, 2.05];

export function buildEingang(kit: Kit) {
  ground(kit);
  facade(kit);
  door(kit);
  letterbox(kit);
  bell(kit);
  canopy(kit);
  walls(kit);
  planter(kit, [X[0] + 0.32, 0, 10.9], 2.6, 3);
  planter(kit, [X[1] - 0.32, 0, 10.9], 2.6, 8);
  kit.block([X[0], X[0] + 0.62], [9.55, 12.25]);
  kit.block([X[1] - 0.62, X[1]], [9.55, 12.25]);
  for (const [x, z] of [
    [-0.12, 12.32],
    [3.12, 12.32],
  ] as const)
    bollard(kit, [x, 0, z]);
  surroundings(kit);
}

function ground(kit: Kit) {
  floor(kit, 'concrete', X, Z);
  // slabs of 60 x 60 cm with sunken joints
  for (let x = X[0] + 0.6; x < X[1]; x += 0.6)
    kit.quad('black', [x - 0.004, 0.0014, Z[1]], [0.008, 0, 0], [0, 0, Z[0] - Z[1]]);
  for (let z = Z[0] + 0.6; z < Z[1]; z += 0.6)
    kit.quad('black', [X[0], 0.0014, z + 0.004], [X[1] - X[0], 0, 0], [0, 0, -0.008]);
  // coir mat in a steel frame
  kit.box('steel', [1.0, 0.012, 0.62], [1.5, 0, Z[0] + 0.42], { bevel: 0.002 });
  kit.box('card', [0.97, 0.018, 0.59], [1.5, 0, Z[0] + 0.42], { bevel: 0.004 });
  for (let i = 0; i < 24; i++)
    kit.box('rubber', [0.012, 0.0195, 0.57], [1.5 - 0.46 + i * 0.04, 0, Z[0] + 0.42]);
}

function facade(kit: Kit) {
  wall(kit, {
    chart: 'e-n',
    surface: 'concreteDark',
    faces: 'S',
    at: Z[0],
    span: [X[0] - 2.4, X[1] + 2.4],
    height: H,
    openings: [{ span: DOOR.span, y: [0, DOOR.height] }],
  });
  kit.box('steel', [X[1] - X[0] + 4.8, 0.09, 0.09], [1.5, H - 0.02, Z[0] + 0.02], { bevel: 0.004 });
  // oak battens to the right of the door carry letterbox and bell
  const [from, to] = [2.14, X[1] + 1.2];
  kit.box('black', [to - from, H - 0.25, 0.012], [(from + to) / 2, 0.08, Z[0] + 0.006]);
  for (let x = from + 0.03; x < to; x += 0.058)
    kit.box('oak', [0.04, H - 0.25, 0.03], [x, 0.08, Z[0] + 0.024], { bevel: 0.003 });
}

/** Front door, open outwards, hinged on the left. */
function door(kit: Kit) {
  const [w, h, t] = [0.94, 2.14, 0.062];
  kit.at([DOOR.span[0] + 0.02, 0.02, Z[0] + 0.03], -96, () => {
    const x = w / 2;
    kit.box('oakDark', [w, h, t], [x, 0, 0], { bevel: 0.004 });
    // tall narrow pane
    kit.box('steel', [0.2, 1.66, t + 0.008], [0.62, 0.27, 0], { bevel: 0.002 });
    kit.box('glass', [0.168, 1.628, t + 0.012], [0.62, 0.286, 0]);
    for (const s of [-1, 1]) {
      const z = s * (t / 2 + 0.045);
      kit.cylinder('steelLight', [0.0125, 0.0125, 1.2], [0.86, 0.45, z], { segments: 24 });
      for (const y of [0.6, 1.5])
        kit.cylinder(
          'steelLight',
          [0.007, 0.007, 0.045],
          [0.86, y, s > 0 ? t / 2 : -t / 2 - 0.045],
          { tilt: [90, 0, 0], segments: 16 }
        );
      kit.lathe(
        'steelLight',
        [
          [0, 0.007],
          [0.024, 0.007],
          [0.026, 0.004],
          [0.026, 0],
        ],
        [0.8, 1.02, (s * t) / 2],
        { tilt: [s * 90, 0, 0], segments: 32 }
      );
      kit.box('black', [0.0032, 0.0095, 0.0012], [0.8, 1.0125, s * (t / 2 + 0.0072)]);
    }
    for (const y of [0.22, 1.05, 1.86])
      kit.cylinder('steelLight', [0.0095, 0.0095, 0.1], [-0.012, y, -t / 2], { segments: 18 });
    kit.box('steelLight', [0.0025, 0.24, 0.022], [w + 0.0005, 0.92, 0]);
  });
  kit.block([0.9, 1.14], [Z[0], Z[0] + 1.02]);
}

function letterbox(kit: Kit) {
  const { x, y } = STATIONS.find(({ id }) => id === 'post')!.place;
  kit.at([x, y, Z[0] + 0.04], 0, () => {
    const [w, h, d] = [0.42, 0.34, 0.13];
    const base = 0.14;
    // body with a sloping roof
    const side: [number, number][] = [
      [0, 0],
      [d, 0],
      [d, h - 0.035],
      [d + 0.012, h - 0.036],
      [d + 0.012, h - 0.028],
      [0, h],
    ];
    kit.extrude(
      'steel',
      side.map(([z, v]) => [-z, v]),
      w,
      [0, base, 0],
      { turn: 90, bevel: 0.0022 }
    );
    kit.box('steel', [w - 0.012, 0.215, 0.004], [0, base + 0.012, d + 0.0015], { bevel: 0.0015 });
    // flap over the slot
    kit.box('black', [w - 0.05, 0.034, 0.003], [0, base + 0.247, d + 0.0005]);
    kit.tipped([0, base + 0.288, d + 0.005], [-7, 0, 0], () => {
      kit.box('steelLight', [w - 0.036, 0.05, 0.003], [0, -0.05, 0], { bevel: 0.0012 });
      kit.cylinder('steelLight', [0.0032, 0.0032, w - 0.03], [-(w - 0.03) / 2, 0, 0], {
        tilt: [0, 0, -90],
        segments: 14,
      });
    });
    // letter sticking out a little
    kit.box('paper', [0.22, 0.004, 0.09], [0.04, base + 0.243, d + 0.012], { tilt: [9, 4, 0] });
    kit.lathe(
      'steelLight',
      [
        [0, 0.006],
        [0.0095, 0.006],
        [0.011, 0.003],
        [0.011, 0],
      ],
      [0, base + 0.196, d + 0.0035],
      { tilt: [90, 0, 0], segments: 28 }
    );
    kit.box('black', [0.0018, 0.008, 0.001], [0, base + 0.192, d + 0.0095]);
    kit.box('black', [0.3, 0.062, 0.002], [0, base + 0.082, d + 0.004], { bevel: 0.0008 });
    kit.panel('label', [0.29, 0.054], [0, base + 0.113, d + 0.0066], { tag: 'plate:post' });
    // tube for the newspaper
    kit.lathe(
      'steel',
      [
        [0.052, 0],
        [0.056, 0],
        [0.056, w],
        [0.052, w],
        [0.052, 0],
      ],
      [-w / 2, 0.068, 0.062],
      { tilt: [0, 0, -90], segments: 44 }
    );
    kit.lathe(
      'paper',
      [
        [0, 0],
        [0.034, 0],
        [0.036, 0.004],
        [0.036, 0.3],
        [0, 0.3],
      ],
      [w / 2 - 0.27, 0.055, 0.062],
      { tilt: [0, 0, -90], segments: 30 }
    );
    for (const s of [-1, 1]) kit.box('steel', [0.03, 0.05, 0.02], [s * 0.12, 0.106, 0.03]);
  });
}

function bell(kit: Kit) {
  kit.at([2.34, 1.18, Z[0] + 0.04], 0, () => {
    kit.box('steelLight', [0.09, 0.2, 0.012], [0, 0, 0.006], { bevel: 0.004 });
    kit.lathe(
      'steel',
      [
        [0, 0.004],
        [0.012, 0.005],
        [0.0145, 0.003],
        [0.0145, 0],
      ],
      [0, 0.05, 0.012],
      { tilt: [90, 0, 0], segments: 32 }
    );
    kit.lathe(
      'accent',
      [
        [0.0155, 0.0012],
        [0.018, 0.0012],
        [0.018, 0],
        [0.0155, 0],
      ],
      [0, 0.05, 0.012],
      { tilt: [90, 0, 0], segments: 32 }
    );
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 6; c++)
        kit.cylinder(
          'black',
          [0.0021, 0.0021, 0.0006],
          [-0.0225 + c * 0.009, 0.13 + r * 0.011, 0.012],
          { tilt: [90, 0, 0], segments: 10 }
        );
  });
}

/** Slab over the door with a recessed line of light. */
function canopy(kit: Kit) {
  const [x0, x1, y, d] = [0.35, 3.75, 2.52, 1.25];
  const mid = (x0 + x1) / 2;
  kit.box('steel', [x1 - x0, 0.12, d], [mid, y, Z[0] + d / 2], { bevel: 0.004 });
  kit.box('oak', [x1 - x0 - 0.06, 0.012, d - 0.05], [mid, y - 0.011, Z[0] + d / 2], {
    across: true,
  });
  for (const z of [0.3, 0.92]) {
    kit.box('black', [x1 - x0 - 0.3, 0.004, 0.036], [mid, y - 0.0135, Z[0] + z]);
    kit.quad(
      'lamp',
      [x0 + 0.17, y - 0.0142, Z[0] + z - 0.012],
      [x1 - x0 - 0.34, 0, 0],
      [0, 0, 0.024]
    );
    kit.light('#ffe2c0', 17, [mid, y - 0.02, Z[0] + z], [x1 - x0 - 0.34, 0, 0], [0, 0, 0.03], 0.4);
  }
}

function walls(kit: Kit) {
  const [h, t] = [1.12, 0.14];
  const block = (x: [number, number], z: [number, number]) => {
    kit.box('concrete', [x[1] - x[0], h, z[1] - z[0]], [(x[0] + x[1]) / 2, 0, (z[0] + z[1]) / 2], {
      bevel: 0.004,
    });
    kit.box(
      'steel',
      [x[1] - x[0] + 0.03, 0.014, z[1] - z[0] + 0.03],
      [(x[0] + x[1]) / 2, h, (z[0] + z[1]) / 2],
      { bevel: 0.003 }
    );
  };
  block([X[0] - t, X[0]], [Z[0], Z[1] + t]);
  block([X[1], X[1] + t], [Z[0], Z[1] + t]);
  block([X[0], GATE[0]], [Z[1], Z[1] + t]);
  block([GATE[1], X[1]], [Z[1], Z[1] + t]);
  // gate of flat bars
  const [a, b] = [GATE[0] + 0.02, GATE[1] - 0.02];
  const z = Z[1] + t / 2;
  for (const y of [0.09, 0.98]) kit.box('steel', [b - a, 0.04, 0.03], [(a + b) / 2, y, z]);
  for (let i = 0; i <= 15; i++)
    kit.box('steel', [i % 15 ? 0.012 : 0.04, 1.0, 0.026], [a + ((b - a) * i) / 15, 0.06, z]);
  kit.box('steelLight', [0.02, 0.012, 0.09], [b - 0.09, 0.94, z - 0.05], { bevel: 0.004 });
}

/** Raised bed with ornamental grass. */
function planter(kit: Kit, at: Vec3, length: number, seed: number) {
  const random = dice(seed * 911);
  kit.at(at, 0, () => {
    const [w, h, t] = [0.44, 0.42, 0.012];
    for (const s of [-1, 1]) {
      kit.box('rust', [t, h, length], [(s * (w - t)) / 2, 0, 0]);
      kit.box('rust', [w, h, t], [0, 0, (s * (length - t)) / 2]);
      kit.box('rust', [0.03, 0.006, length], [(s * (w - 0.03)) / 2, h, 0]);
    }
    kit.box('rubber', [w - 2 * t, 0.02, length - 2 * t], [0, h - 0.05, 0]);
    const tufts = Math.round(length / 0.3);
    for (let i = 0; i < tufts; i++) {
      const [cx, cz] = [
        (random() - 0.5) * 0.1,
        -length / 2 + 0.17 + (i * (length - 0.34)) / (tufts - 1),
      ];
      const size = 0.42 + random() * 0.2;
      for (let k = 0; k < 46; k++) {
        const a = random() * Math.PI * 2;
        const lean = 0.1 + random() * 0.62;
        const long = size * (0.7 + random() * 0.5);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const root = random() * 0.035;
        const spine = Array.from({ length: 6 }, (_, q): Vec3 => {
          const u = q / 5;
          const out = root + long * lean * u ** 1.7 * 0.8;
          return [cx + c * out, h - 0.035 + long * (u - 0.42 * lean * u ** 2.6), cz + s * out];
        });
        kit.mesh('leaf', leaf(spine, [0.004, 0.0052, 0.005, 0.0042, 0.0028, 0], [-s, 0, c]));
      }
    }
  });
}

function bollard(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    kit.extrude('steel', roundRect(0.09, 0.09, 0.012, 4), 0.62, [0, 0.31, 0], { tilt: [90, 0, 0] });
    kit.box('lamp', [0.076, 0.05, 0.076], [0, 0.62, 0]);
    kit.extrude('steel', roundRect(0.09, 0.09, 0.012, 4), 0.03, [0, 0.685, 0], {
      tilt: [90, 0, 0],
    });
    for (const turn of [0, 90, 180, 270])
      kit.at([0, 0, 0], turn, () =>
        kit.light('#ffcf98', 9, [0, 0.645, 0.041], [0.07, 0, 0], [0, 0.045, 0], 0)
      );
  });
}

/** Sky and trees around the forecourt. */
function surroundings(kit: Kit) {
  floor(kit, 'slate', [X[0] - 9, X[1] + 9], [Z[1] + 0.2, 17.4], -0.03);
  outside(kit, [1.5, -2.4, 17.3], 27, 10, 180);
  outside(kit, [-9.2, -2.4, 12], 17, 10, 90);
  outside(kit, [12.2, -2.4, 12], 17, 10, -90);
  const top = 7.55;
  kit.quad('sky', [-9.4, H + 0.05, Z[0] - 0.12], [21.8, 0, 0], [0, top - H, 0], { tag: 'evening' });
  kit.quad('sky', [-9.4, top, Z[0] - 0.2], [21.8, 0, 0], [0, 0, 8.4], { tag: 'evening' });
  kit.light('#7fa0d8', 0.42, [1.5, top - 0.1, 13.2], [20, 0, 0], [0, 0, 7.4]);
}
