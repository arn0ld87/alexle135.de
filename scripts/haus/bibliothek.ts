/** Library: the bookcase the articles stand in, a reading chair by the window and a ladder. */
import { DOORS, roomById } from '../../src/haus/plan';
import { COMPARTMENTS, SHELF } from '../../src/haus/shelf';
import type { Kit, Vec3 } from './kit';
import { armchair, floorLamp, outside, pendantShade, plant, rug, window } from './moebel';
import { cushion } from './shapes';
import { ceiling, floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('bibliothek').bounds;
const DOOR = DOORS.find((door) => door.room === 'bibliothek')!;
const PANE = { x: [4.7, 7.1] as [number, number], y: [0.62, 2.35] as [number, number] };
const WIDTH = SHELF.bays * SHELF.bay + SHELF.board;

export function buildBibliothek(kit: Kit) {
  shell(kit);
  const middle = (PANE.x[0] + PANE.x[1]) / 2;
  kit.at([middle, PANE.y[0], Z[0]], 0, () =>
    window(kit, [PANE.x[1] - PANE.x[0], PANE.y[1] - PANE.y[0]])
  );
  outside(kit, [middle, -2.5, Z[0] - 7], 30, 10, 0, 6.6);
  bench(kit, middle);
  // frame of the bookcase: x from left to right as seen by a visitor, +z into the room
  kit.at([X[1], 0, SHELF.z - SHELF.board / 2 + WIDTH / 2], -90, () => bookcase(kit));
  kit.block([SHELF.x - 0.03, X[1]], [SHELF.z - 0.03, SHELF.z + WIDTH]);
  ladder(kit);
  rug(kit, [2.1, 1.7], [6.05, 0, 2.75], 'petrol', 'slate');
  armchair(kit, [6.0, 0, 3.3], 152, 'linen');
  kit.block([5.6, 6.4], [2.92, 3.72]);
  sideTable(kit, [6.72, 0, 3.35]);
  kit.block([6.52, 6.92], [3.15, 3.55]);
  floorLamp(kit, [5.32, 0, 3.78]);
  kit.block([5.15, 5.5], [3.6, 3.95]);
  picture(kit);
  plant(kit, [3.62, 0, 0.42], { height: 0.95, leaves: 13, seed: 11 });
  kit.block([3.4, 3.85], [0.2, 0.65]);
  pendantShade(kit, [6.05, 2.18, 2.2], H, 0.24, 1.3);
}

function shell(kit: Kit) {
  floor(kit, 'parquet', X, Z);
  wall(kit, {
    chart: 'b-n',
    surface: 'concrete',
    faces: 'S',
    at: Z[0],
    span: X,
    height: H,
    openings: [{ span: PANE.x, y: PANE.y }],
  });
  wall(kit, { chart: 'b-e', surface: 'concreteDark', faces: 'W', at: X[1], span: Z, height: H });
  wall(kit, { chart: 'b-s', surface: 'concrete', faces: 'N', at: Z[1], span: X, height: H });
  wall(kit, {
    chart: 'b-w',
    surface: 'concrete',
    faces: 'E',
    at: X[0],
    span: Z,
    height: H,
    openings: [{ span: DOOR.span, y: [0, DOOR.height] }],
  });
  ceiling(kit, 'ceiling', X, Z, H);
}

/** Oak bookcase over closed cupboards; the three middle rows belong to the articles. */
function bookcase(kit: Kit) {
  const { bays, bay, board, depth, rows, clear } = SHELF;
  const bottom = Math.min(...rows) - board;
  const top = Math.max(...rows) + 2 * (clear + board);
  const left = -WIDTH / 2 + board / 2;
  for (let i = 0; i <= bays; i++)
    kit.box('oak', [board, top, depth], [left + i * bay, 0, depth / 2], { bevel: 0.002 });
  const levels = [...rows.map((y) => y - board), Math.max(...rows) + clear, top - board];
  for (const y of levels)
    for (let i = 0; i < bays; i++)
      kit.box('oak', [bay - board, board, depth - 0.004], [left + (i + 0.5) * bay, y, depth / 2], {
        bevel: 0.002,
      });
  kit.box('oakDark', [WIDTH - 0.01, top - 0.05, 0.008], [0, 0.03, 0.008]);
  kit.box('steel', [WIDTH - 0.04, 0.07, depth - 0.05], [0, 0, depth / 2 - 0.02]);
  for (let i = 0; i < bays; i++) {
    const x = left + (i + 0.5) * bay;
    for (const s of [-1, 1]) {
      kit.box(
        'oak',
        [bay / 2 - 0.006, bottom - 0.085, 0.019],
        [x + (s * bay) / 4, 0.078, depth + 0.003],
        { bevel: 0.002 }
      );
      kit.cylinder('steel', [0.009, 0.012, 0.018], [x + s * 0.045, bottom - 0.12, depth + 0.012], {
        tilt: [90, 0, 0],
        segments: 20,
      });
    }
    // dimmed line of light under every board
    for (const y of [levels[0], levels[1], levels[3]]) {
      kit.box('steel', [bay - board - 0.02, 0.007, 0.014], [x, y - 0.007, depth - 0.02]);
      kit.quad(
        'lamp',
        [x - bay / 2 + 0.03, y - 0.0075, depth - 0.025],
        [bay - 0.06, 0, 0],
        [0, 0, 0.009]
      );
      kit.light(
        '#ffdcb4',
        26,
        [x, y - 0.009, depth - 0.02],
        [bay - 0.06, 0, 0],
        [0, -0.006, 0.008],
        0
      );
    }
  }
  // edge labels: when the articles of a compartment were written
  COMPARTMENTS.forEach(({ id, y }, i) => {
    const x = left + ((i % bays) + 0.5) * bay;
    kit.panel('label', [0.36, 0.0202], [x, y - board / 2, depth + 0.0008], { tag: id });
  });
  upperRow(kit, left, Math.max(...rows) + clear + board);
}

/** Boxes, a globe and bookends on the top board, out of reach of the articles. */
function upperRow(kit: Kit, left: number, y: number) {
  const z = 0.17;
  const x = (bay: number) => left + (bay + 0.5) * SHELF.bay;
  for (const [i, s] of (['slate', 'petrol', 'slate'] as const).entries()) {
    const at: Vec3 = [x(0) - 0.25 + i * 0.25, y, z + 0.01];
    kit.box(s, [0.235, 0.2, 0.28], at, { bevel: 0.004 });
    kit.box(s, [0.239, 0.06, 0.284], [at[0], y + 0.145, at[2]], { bevel: 0.004 });
    kit.box('steelLight', [0.07, 0.032, 0.003], [at[0], y + 0.07, z + 0.151], { bevel: 0.001 });
    kit.box('paper', [0.06, 0.022, 0.0034], [at[0], y + 0.075, z + 0.1512]);
  }
  globe(kit, [x(1) - 0.12, y, z]);
  const colours = [
    'rust',
    'putty',
    'petrol',
    'black',
    'slate',
    'leaf',
    'grey',
    'rust',
    'linen',
  ] as const;
  colours.forEach((s, i) => {
    const t = 0.03 + ((i * 7) % 5) * 0.004;
    kit.box(s, [t, 0.23 + ((i * 5) % 4) * 0.015, 0.17], [x(2) - 0.3 + i * 0.039, y, z + 0.03], {
      bevel: 0.003,
    });
  });
  kit.box('steel', [0.004, 0.17, 0.12], [x(2) + 0.056, y, z + 0.03]);
  kit.box('steel', [0.1, 0.003, 0.12], [x(2) + 0.1, y, z + 0.03]);
  for (let i = 0; i < 3; i++)
    kit.box(
      (['black', 'linen', 'slate'] as const)[i],
      [0.27 - i * 0.02, 0.032, 0.19],
      [x(3) - 0.16, y + i * 0.033, z + 0.02],
      { turn: i * 5 - 4, bevel: 0.003 }
    );
  kit.lathe(
    'putty',
    [
      [0, 0],
      [0.05, 0],
      [0.085, 0.05],
      [0.09, 0.1],
      [0.06, 0.17],
      [0.032, 0.205],
      [0.036, 0.24],
      [0.03, 0.24],
      [0.026, 0.205],
      [0, 0.19],
    ],
    [x(3) + 0.2, y, z],
    { segments: 44 }
  );
}

function globe(kit: Kit, [x, y, z]: Vec3) {
  kit.lathe(
    'oakDark',
    [
      [0, 0],
      [0.07, 0],
      [0.072, 0.008],
      [0.05, 0.018],
      [0.014, 0.026],
      [0.01, 0.06],
      [0, 0.06],
    ],
    [x, y, z],
    { segments: 36 }
  );
  const [r, c] = [0.098, y + 0.18];
  kit.lathe(
    'petrol',
    Array.from({ length: 25 }, (_, i): [number, number] => {
      const a = -Math.PI / 2 + (i / 24) * Math.PI;
      return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r];
    }),
    [x, c, z],
    { tilt: [0, 0, -23], segments: 48 }
  );
  // brass meridian and the equator line
  const ring = Array.from({ length: 21 }, (_, i): Vec3 => {
    const a = -Math.PI / 2 - 0.42 + (i / 20) * (Math.PI + 0.04);
    return [x + Math.cos(a) * (r + 0.011), c + Math.sin(a) * (r + 0.011), z];
  });
  kit.tube('brass', ring, 0.0036, { steps: 60 });
  kit.lathe(
    'brass',
    [
      [r + 0.0004, -0.0008],
      [r + 0.0012, 0],
      [r + 0.0004, 0.0008],
    ],
    [x, c, z],
    { tilt: [0, 0, -23], segments: 48 }
  );
}

/** Ladder hanging from a rail at the right end of the case. */
function ladder(kit: Kit) {
  const top = 2.36;
  const right = SHELF.z + WIDTH;
  kit.cylinder('steel', [0.011, 0.011, WIDTH + 0.2], [SHELF.x - 0.045, top, SHELF.z - 0.1], {
    tilt: [90, 0, 0],
    segments: 18,
  });
  for (let i = 0; i < 4; i++)
    kit.box(
      'steel',
      [0.05, 0.016, 0.016],
      [SHELF.x - 0.022, top - 0.008, SHELF.z + 0.1 + i * ((WIDTH - 0.2) / 3)]
    );
  const [reach, w] = [0.46, 0.42];
  const lean = (Math.atan2(reach, top) * 180) / Math.PI;
  const long = Math.hypot(reach, top) + 0.04;
  kit.at([SHELF.x - 0.075 - reach, 0, right - 0.12], -90, () =>
    kit.tipped([0, 0.02, 0], [-lean, 0, 0], () => {
      for (const s of [-1, 1]) {
        kit.box('oak', [0.026, long, 0.062], [(s * w) / 2, 0, 0], { bevel: 0.005 });
        kit.box('rubber', [0.03, 0.02, 0.066], [(s * w) / 2, -0.012, 0], { bevel: 0.004 });
        kit.box('steel', [0.008, 0.1, 0.03], [(s * w) / 2 + s * 0.016, long - 0.1, -0.02]);
      }
      for (let i = 1; i < 8; i++)
        kit.box('oak', [w - 0.02, 0.022, 0.07], [0, i * 0.285, 0], {
          tilt: [lean, 0, 0],
          bevel: 0.004,
        });
    })
  );
  kit.block([SHELF.x - 0.62, SHELF.x], [right - 0.36, right + 0.12]);
}

function bench(kit: Kit, x: number) {
  const w = PANE.x[1] - PANE.x[0] + 0.1;
  kit.at([x, 0, Z[0]], 0, () => {
    kit.box('oak', [w, 0.03, 0.46], [0, 0.39, 0.23], { bevel: 0.004 });
    for (let i = 0; i <= 3; i++)
      kit.box('oak', [0.026, 0.39, 0.43], [-w / 2 + 0.013 + ((w - 0.026) * i) / 3, 0, 0.225], {
        bevel: 0.002,
      });
    kit.box('oakDark', [w - 0.05, 0.36, 0.01], [0, 0.02, 0.02]);
    kit.box('oak', [w - 0.05, 0.02, 0.42], [0, 0.03, 0.23]);
    for (let i = 0; i < 2; i++)
      kit.mesh('fabric', cushion([w / 2 - 0.012, 0.085, 0.45], 0.028, 0.012), [
        (i - 0.5) * (w / 2),
        0.42,
        0.232,
      ]);
    kit.mesh('rust', cushion([0.42, 0.13, 0.4], 0.05, 0.05), [-w / 2 + 0.25, 0.69, 0.13], {
      tilt: [68, 0, 6],
    });
    // baskets and a stack of magazines below
    for (const s of [-1, 0]) {
      const at = s * (w / 3);
      kit.box('card', [0.56, 0.24, 0.34], [at, 0.05, 0.24], { bevel: 0.02 });
      for (let r = 0; r < 6; r++)
        kit.box('card', [0.568, 0.008, 0.348], [at, 0.07 + r * 0.036, 0.24], { bevel: 0.003 });
      kit.box('black', [0.13, 0.022, 0.004], [at, 0.22, 0.414], { bevel: 0.002 });
    }
    for (let i = 0; i < 9; i++)
      kit.box(
        (['paper', 'slate', 'greyLight'] as const)[i % 3],
        [0.21, 0.007, 0.28],
        [w / 3 + (i % 2) * 0.006, 0.05 + i * 0.0074, 0.23],
        { turn: (i * 5) % 7, bevel: 0.001 }
      );
  });
  kit.block([x - w / 2, x + w / 2], [Z[0], Z[0] + 0.46]);
}

function sideTable(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    kit.lathe(
      'black',
      [
        [0, 0],
        [0.13, 0],
        [0.132, 0.004],
        [0.126, 0.01],
        [0.014, 0.014],
        [0, 0.014],
      ],
      [0, 0, 0],
      { segments: 40 }
    );
    kit.cylinder('black', [0.011, 0.011, 0.47], [0, 0.012, 0], { segments: 18 });
    kit.lathe(
      'oak',
      [
        [0, 0],
        [0.19, 0],
        [0.2, 0.007],
        [0.2, 0.018],
        [0.196, 0.022],
        [0, 0.022],
      ],
      [0, 0.48, 0],
      { segments: 56 }
    );
    // open book lying face down, and a cup
    kit.at([-0.05, 0.502, 0.03], 24, () => {
      for (const s of [-1, 1]) {
        kit.box('petrol', [0.128, 0.0022, 0.19], [s * 0.062, 0.008, 0], {
          tilt: [0, 0, s * -7],
          bevel: 0.0008,
        });
        kit.box('paper', [0.122, 0.006, 0.182], [s * 0.061, 0.0015, 0], { tilt: [0, 0, s * -5] });
      }
    });
    kit.lathe(
      'white',
      [
        [0, 0.002],
        [0.027, 0.002],
        [0.036, 0.02],
        [0.039, 0.07],
        [0.036, 0.07],
        [0.033, 0.02],
        [0, 0.009],
      ],
      [0.1, 0.502, -0.07],
      { segments: 44 }
    );
    kit.lathe(
      'rust',
      [
        [0.0352, 0],
        [0, 0.0005],
      ],
      [0.1, 0.557, -0.07],
      { segments: 40 }
    );
    kit.tube(
      'white',
      [
        [0.1375, 0.558, -0.07],
        [0.158, 0.556, -0.07],
        [0.161, 0.538, -0.07],
        [0.1355, 0.524, -0.07],
      ],
      0.0042,
      { steps: 26 }
    );
  });
}

/** Digital picture frame with the logo on the wall towards the living room. */
function picture(kit: Kit) {
  kit.at([5.95, 1.34, Z[1]], 180, () => {
    const [w, h] = [1.12, 0.63];
    kit.box('oak', [w + 0.05, h + 0.05, 0.035], [0, 0, 0.02], { bevel: 0.004 });
    kit.box('black', [w + 0.02, h + 0.02, 0.01], [0, 0.015, 0.035], { bevel: 0.002 });
    kit.panel('screen', [w, h], [0, 0.015 + h / 2 + 0.01, 0.0412], { tag: 'logo' });
    kit.light('#c9d6e2', 0.35, [0, 0.34, 0.06], [w, 0, 0], [0, h, 0]);
  });
}
