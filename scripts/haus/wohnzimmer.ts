/** Living room: sofa by the wall, screen and portrait opposite the door, the garden behind glass. */
import { DOORS, roomById } from '../../src/haus/plan';
import { STATIONS } from '../../src/haus/stations';
import type { Kit, Vec3 } from './kit';
import { armchair, curtain, floorLamp, outside, pendantShade, plant, rug, window } from './moebel';
import { cushion } from './shapes';
import { ceiling, floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('wohnzimmer').bounds;
const DOOR = DOORS.find((door) => door.room === 'wohnzimmer')!;
const PANE = { x: [4.5, 8.7] as [number, number], y: [0.18, 2.5] as [number, number] };
const placeOf = (id: string) => STATIONS.find((station) => station.id === id)!.place;

export function buildWohnzimmer(kit: Kit) {
  shell(kit);
  const middle = (PANE.x[0] + PANE.x[1]) / 2;
  const wide = PANE.x[1] - PANE.x[0];
  kit.at([middle, PANE.y[0], Z[1]], 180, () =>
    window(kit, [wide, PANE.y[1] - PANE.y[0]], { panes: 4, glow: 0.55 })
  );
  outside(kit, [middle, -2.6, Z[1] + 6.4], 27, 10, 180, 6);
  for (const s of [-1, 1])
    curtain(kit, 'linen', [0.62, 2.72], [middle + s * (wide / 2 + 0.18), 0.02, Z[1] - 0.09]);
  kit.box('steel', [wide + 1.2, 0.022, 0.03], [middle, 2.745, Z[1] - 0.09], { bevel: 0.004 });
  rug(kit, [3.2, 2.1], [5.75, 0, 6.35], 'linen', 'slate');
  sofa(kit, [5.7, 0, Z[0] + 0.08]);
  kit.block([4.4, 7.0], [Z[0], Z[0] + 1.02]);
  coffeeTable(kit);
  kit.block([5.1, 6.34], [6.18, 6.86]);
  armchair(kit, [7.55, 0, 6.05], -112, 'fabric');
  kit.block([7.15, 7.95], [5.65, 6.45]);
  prints(kit);
  portrait(kit);
  sideboard(kit);
  floorLamp(kit, [7.32, 0, 4.95], 1.7);
  kit.block([7.15, 7.5], [4.78, 5.12]);
  plant(kit, [9.12, 0, 4.95], { height: 1.15, leaves: 17, seed: 23, pot: 0.18 });
  kit.block([8.9, 9.4], [4.7, 5.2]);
  pendantShade(kit, [5.72, 1.98, 6.5], H, 0.22, 1.7);
}

function shell(kit: Kit) {
  floor(kit, 'parquet', X, Z, 0, { across: true });
  wall(kit, { chart: 'l-n', surface: 'plaster', faces: 'S', at: Z[0], span: X, height: H });
  wall(kit, { chart: 'l-e', surface: 'concreteDark', faces: 'W', at: X[1], span: Z, height: H });
  wall(kit, {
    chart: 'l-s',
    surface: 'plaster',
    faces: 'N',
    at: Z[1],
    span: X,
    height: H,
    openings: [{ span: PANE.x, y: PANE.y }],
  });
  wall(kit, {
    chart: 'l-w',
    surface: 'plaster',
    faces: 'E',
    at: X[0],
    span: Z,
    height: H,
    openings: [{ span: DOOR.span, y: [0, DOOR.height] }],
  });
  ceiling(kit, 'ceiling', X, Z, H);
  for (const [z, x0, x1] of [
    [Z[0] + 0.006, X[0], X[1]],
    [Z[1] - 0.006, X[0], X[1]],
  ])
    kit.box('steel', [x1 - x0, 0.06, 0.012], [(x0 + x1) / 2, 0, z]);
}

/** Three-seater, 2.4 m wide, open towards +z. */
function sofa(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    const [w, d] = [2.4, 0.9];
    kit.box('oak', [w - 0.1, 0.05, d - 0.08], [0, 0.13, d / 2], { bevel: 0.008 });
    for (const x of [-1, 1])
      for (const z of [0.09, d - 0.09])
        kit.cylinder('oak', [0.015, 0.024, 0.135], [x * (w / 2 - 0.13), 0, z], { segments: 20 });
    kit.mesh('fabric', cushion([w - 0.04, 0.13, d - 0.02], 0.035, 0.004), [0, 0.178, d / 2]);
    for (const s of [-1, 1])
      kit.mesh('fabric', cushion([0.17, 0.4, d], 0.06, 0.01), [s * (w / 2 - 0.085), 0.19, d / 2]);
    const seat = (w - 0.34) / 3;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * seat;
      kit.mesh('fabric', cushion([seat - 0.006, 0.16, 0.68], 0.045, 0.022), [x, 0.3, d - 0.34]);
      kit.mesh('fabric', cushion([seat - 0.012, 0.19, 0.46], 0.07, 0.034), [x, 0.655, 0.09], {
        tilt: [79, 0, 0],
      });
    }
    kit.mesh('fabric', cushion([w - 0.04, 0.58, 0.14], 0.05, 0.004), [0, 0.19, 0.075]);
    kit.mesh('petrol', cushion([0.46, 0.13, 0.44], 0.05, 0.05), [-0.79, 0.66, 0.4], {
      tilt: [66, 0, -9],
    });
    kit.mesh('orange', cushion([0.42, 0.12, 0.4], 0.05, 0.048), [0.82, 0.65, 0.41], {
      tilt: [64, 0, 11],
    });
    // blanket over the arm
    const drape = (x: number): [number, number][] => [
      [x - 0.1, 0.22],
      [x - 0.098, 0.585],
      [x - 0.07, 0.606],
      [x + 0.07, 0.606],
      [x + 0.098, 0.585],
      [x + 0.1, 0.3],
    ];
    const line = drape(w / 2 - 0.085);
    kit.extrude(
      'putty',
      [
        ...line,
        ...[...line]
          .reverse()
          .map(([a, b], i): [number, number] => [
            a + (i > 3 ? -0.006 : i < 2 ? 0.006 : 0),
            b + (i > 1 && i < 4 ? 0.007 : 0),
          ]),
      ].reverse(),
      0.42,
      [0, 0, 0.55]
    );
  });
}

function coffeeTable(kit: Kit) {
  kit.at([5.72, 0, 6.52], 0, () => {
    kit.box('oak', [1.2, 0.032, 0.62], [0, 0.368, 0], { bevel: 0.012 });
    kit.box('oak', [1.0, 0.018, 0.46], [0, 0.14, 0], { bevel: 0.006 });
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        kit.box('steel', [0.026, 0.37, 0.026], [x * 0.53, 0, z * 0.25], { bevel: 0.004 });
    album(kit, [0, 0.4, 0]);
    kit.lathe(
      'slate',
      [
        [0, 0.003],
        [0.05, 0.003],
        [0.095, 0.03],
        [0.12, 0.062],
        [0.115, 0.063],
        [0.088, 0.034],
        [0, 0.012],
      ],
      [-0.43, 0.4, -0.04],
      { segments: 48 }
    );
    const tones = ['leaf', 'rust', 'leaf'] as const;
    tones.forEach((s, i) =>
      kit.lathe(
        s,
        Array.from({ length: 13 }, (_, k): [number, number] => {
          const a = -Math.PI / 2 + (k / 12) * Math.PI;
          return [
            Math.max(0, Math.cos(a)) * 0.035 * (1 - 0.1 * Math.sin(a)),
            Math.sin(a) * 0.032 - (k === 12 ? 0.005 : 0),
          ];
        }),
        [-0.43 + Math.cos(i * 2.1) * 0.042, 0.45, -0.04 + Math.sin(i * 2.1) * 0.042],
        { segments: 28 }
      )
    );
    for (let i = 0; i < 3; i++)
      kit.box(
        (['slate', 'paper', 'petrol'] as const)[i],
        [0.26, 0.016, 0.2],
        [0.42, 0.4 + i * 0.0165, 0.02],
        { turn: 6 - i * 7, bevel: 0.002 }
      );
    for (let i = 0; i < 4; i++)
      kit.box(
        (['greyLight', 'slate', 'rust', 'paper'] as const)[i],
        [0.29, 0.008, 0.22],
        [-0.2, 0.158 + i * 0.0085, 0],
        { turn: i * 4 - 5, bevel: 0.001 }
      );
  });
}

/** Open photo album: two arched pages over a dark cover. */
function album(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    kit.box('slate', [0.52, 0.004, 0.34], [0, 0, 0], { bevel: 0.0015 });
    for (const s of [-1, 1]) {
      const curve = Array.from({ length: 10 }, (_, i): [number, number] => {
        const t = i / 9;
        return [
          s * 0.25 * t,
          0.007 +
            0.011 * Math.sin(Math.min(1, t * 1.5) * Math.PI) * (1 - t * 0.6) +
            0.004 * (1 - t),
        ];
      });
      const outline = [...curve, [s * 0.25, 0.004], [0, 0.004]] as [number, number][];
      kit.extrude('paper', s > 0 ? outline.reverse() : outline, 0.32, [0, 0, 0]);
      kit.panel('label', [0.2, 0.27], [s * 0.128, 0.0245, 0], {
        tilt: [-90, 0, 0],
        tag: `page:${s < 0 ? 'weg-1' : 'weg-2'}`,
      });
    }
  });
}

/** Three framed sheets with the principles. */
function prints(kit: Kit) {
  const { x, y, z, h } = placeOf('grundsaetze');
  for (let i = 0; i < 3; i++) {
    kit.at([x + (i - 1) * 0.65, y, z - 0.04], 0, () => {
      const [w, tall, b] = [0.54, h, 0.018];
      for (const s of [-1, 1]) {
        kit.box('oakDark', [b, tall, 0.028], [(s * (w - b)) / 2, 0, 0.018], { bevel: 0.002 });
        kit.box('oakDark', [w - 2 * b, b, 0.028], [0, s < 0 ? 0 : tall - b, 0.018], {
          bevel: 0.002,
        });
      }
      kit.box('paper', [w - 0.03, tall - 0.03, 0.004], [0, 0.015, 0.012]);
      kit.panel('label', [w - 0.08, tall - 0.08], [0, tall / 2, 0.0175], { tag: `print:${i}` });
    });
  }
  kit.light('#ffe6c8', 9, [x, 2.82, z + 0.55], [1.9, 0, 0], [0, 0.03, 0.05], 1.2);
  kit.box('black', [1.95, 0.04, 0.05], [x, 2.83, z + 0.56], { bevel: 0.004 });
}

function portrait(kit: Kit) {
  const { x, y, z, w, h } = placeOf('ich');
  kit.at([x + 0.03, y, z], -90, () => {
    const b = 0.022;
    for (const s of [-1, 1]) {
      kit.box('black', [b, h, 0.034], [(s * (w - b)) / 2, 0, 0.018], { bevel: 0.002 });
      kit.box('black', [w - 2 * b, b, 0.034], [0, s < 0 ? 0 : h - b, 0.018], { bevel: 0.002 });
    }
    kit.box('white', [w - 0.03, h - 0.03, 0.004], [0, 0.015, 0.01]);
    kit.panel('picture', [w - 0.16, h - 0.16], [0, h / 2, 0.0146], { tag: 'portrait' });
    // picture light on a curved arm
    kit.tube(
      'brass',
      [
        [0, h - 0.02, 0.02],
        [0, h + 0.05, 0.03],
        [0, h + 0.1, 0.09],
        [0, h + 0.09, 0.15],
      ],
      0.005,
      { steps: 26 }
    );
    kit.cylinder('brass', [0.014, 0.014, 0.42], [-0.21, h + 0.082, 0.155], {
      tilt: [0, 0, -90],
      segments: 24,
    });
    kit.quad('lamp', [-0.2, h + 0.0675, 0.15], [0.4, 0, 0], [0, 0, 0.01]);
    kit.light('#ffe2c0', 34, [0, h + 0.066, 0.155], [0.4, 0, 0], [0, 0.006, 0.012], 0.4);
  });
}

function sideboard(kit: Kit) {
  const top = 0.56;
  kit.at([X[1], 0, 7.35], -90, () => {
    const [w, d] = [2.3, 0.42];
    kit.box('oak', [w, 0.028, d], [0, top - 0.028, d / 2], { bevel: 0.004 });
    kit.box('oak', [w, 0.022, d], [0, 0.16, d / 2], { bevel: 0.003 });
    for (const x of [-w / 2 + 0.012, w / 2 - 0.012])
      kit.box('oak', [0.024, 0.36, d], [x, 0.175, d / 2]);
    kit.box('oakDark', [w - 0.04, 0.35, 0.01], [0, 0.18, 0.02]);
    for (let i = 0; i < 4; i++) {
      const [bw, x] = [(w - 0.06) / 4, -w / 2 + 0.03 + ((w - 0.06) / 4) * (i + 0.5)];
      if (i === 1 || i === 2) {
        // open middle with fine slats
        for (let k = 0; k < 16; k++)
          kit.box(
            'oak',
            [0.012, 0.345, 0.018],
            [x - bw / 2 + 0.018 + k * ((bw - 0.036) / 15), 0.184, d - 0.012],
            { bevel: 0.002 }
          );
      } else kit.box('oak', [bw - 0.005, 0.345, 0.018], [x, 0.184, d - 0.009], { bevel: 0.002 });
    }
    for (const x of [-0.95, 0.95])
      for (const z of [0.06, d - 0.06])
        kit.cylinder('steel', [0.01, 0.014, 0.16], [x, 0, z], { segments: 16 });
    // screen
    const [sw, sh] = [1.46, 0.822];
    const x = 0.12;
    kit.box('black', [sw + 0.02, sh + 0.024, 0.022], [x, 0.86, 0.045], { bevel: 0.004 });
    kit.box('black', [0.9, 0.4, 0.045], [x, 0.98, 0.022], { bevel: 0.01 });
    kit.panel('screen', [sw, sh], [x, 0.872 + sh / 2, 0.0568], { tag: 'logo' });
    kit.light('#c9d6e2', 0.4, [x, 1.28, 0.08], [sw, 0, 0], [0, sh, 0]);
    kit.box('black', [0.92, 0.058, 0.085], [x, top, 0.2], { bevel: 0.01 });
    kit.box('grey', [0.9, 0.046, 0.003], [x, top + 0.006, 0.243]);
    // table lamp at the far end
    kit.lathe(
      'putty',
      [
        [0, 0],
        [0.055, 0],
        [0.09, 0.05],
        [0.095, 0.1],
        [0.06, 0.17],
        [0.018, 0.2],
        [0.014, 0.24],
        [0, 0.24],
      ],
      [0.97, top, 0.2],
      { segments: 44 }
    );
    kit.lathe(
      'shade',
      [
        [0.13, 0],
        [0.1, 0.17],
      ],
      [0.97, top + 0.22, 0.2],
      { segments: 44 }
    );
    kit.lathe(
      'lamp',
      [
        [0.098, 0.17],
        [0.128, 0],
      ],
      [0.97, top + 0.22, 0.2],
      { segments: 44 }
    );
    kit.light('#ffcf98', 14, [0.97, top + 0.218, 0.2], [0.18, 0, 0], [0, 0, 0.18], 0.1);
    kit.light('#ffcf98', 12, [0.97, top + 0.392, 0.2], [0, 0, 0.15], [0.15, 0, 0], 0.1);
    notebook(kit, [placeOf('suche').z - 7.35, top, X[1] - placeOf('suche').x]);
  });
  kit.block([X[1] - 0.45, X[1]], [6.2, 8.5]);
}

/** Notebook lying open with a pencil. */
function notebook(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    kit.box('black', [0.31, 0.003, 0.222], [0, 0, 0], { bevel: 0.001 });
    for (const s of [-1, 1]) {
      kit.box('paper', [0.148, 0.008, 0.21], [s * 0.0755, 0.003, 0], { bevel: 0.002 });
      kit.panel('label', [0.132, 0.19], [s * 0.0755, 0.0114, 0], {
        tilt: [-90, 0, 0],
        tag: `page:${s < 0 ? 'suche-1' : 'suche-2'}`,
      });
    }
    kit.box('petrol', [0.006, 0.0006, 0.27], [0.012, 0.0112, 0.03]);
    kit.at([0.19, 0.0035, 0.01], 12, () => {
      kit.cylinder('petrol', [0.0036, 0.0036, 0.15], [0, 0, -0.075], {
        tilt: [90, 0, 0],
        segments: 6,
      });
      kit.cylinder('card', [0.0036, 0.001, 0.016], [0, 0, 0.075], {
        tilt: [90, 0, 0],
        segments: 6,
      });
      kit.cylinder('black', [0.001, 0.0003, 0.004], [0, 0, 0.091], {
        tilt: [90, 0, 0],
        segments: 6,
      });
    });
  });
}
