/** Hall: parquet, concrete and dark slats under a skylight, a logo wall at the far end. */
import { DOORS, roomById, type Door } from '../../src/haus/plan';
import type { Kit, Vec3 } from './kit';
import { ceiling, floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('flur').bounds;
const WALL = 0.2;
const SKY = { x: [0.95, 2.05] as [number, number], z: [1.4, 7.9] as [number, number], rise: 0.45 };

export function buildFlur(kit: Kit) {
  shell(kit);
  skylight(kit);
  for (const door of DOORS) entrance(kit, door);
  logoWall(kit);
  furniture(kit);
}

function shell(kit: Kit) {
  const holes = (side: Door['side']) =>
    DOORS.filter((door) => door.side === side).map((door) => ({
      span: door.span,
      y: [0, door.height] as [number, number],
    }));
  floor(kit, 'parquet', X, Z);
  wall(kit, {
    chart: 'f-w',
    surface: 'concrete',
    faces: 'E',
    at: X[0],
    span: Z,
    height: H,
    openings: holes('W'),
  });
  wall(kit, {
    chart: 'f-e',
    surface: 'concrete',
    faces: 'W',
    at: X[1],
    span: Z,
    height: H,
    openings: holes('E'),
  });
  wall(kit, { chart: 'f-n', surface: 'concreteDark', faces: 'S', at: Z[0], span: X, height: H });
  wall(kit, {
    chart: 'f-s',
    surface: 'concreteDark',
    faces: 'N',
    at: Z[1],
    span: X,
    height: H,
    openings: holes('S'),
  });
  // ceiling around the skylight
  const c = { chart: 'f-c' };
  ceiling(kit, 'ceiling', X, [Z[0], SKY.z[0]], H, c);
  ceiling(kit, 'ceiling', X, [SKY.z[1], Z[1]], H, c);
  ceiling(kit, 'ceiling', [X[0], SKY.x[0]], SKY.z, H, c);
  ceiling(kit, 'ceiling', [SKY.x[1], X[1]], SKY.z, H, c);
  // shadow gap instead of a skirting board
  const skirting = (side: 'W' | 'E', from: number, to: number) =>
    kit.box(
      'steel',
      [0.012, 0.07, to - from],
      [side === 'W' ? 0.006 : X[1] - 0.006, 0, (from + to) / 2]
    );
  let from = Z[0];
  for (const side of ['W', 'E'] as const) {
    from = Z[0];
    for (const door of DOORS.filter((d) => d.side === side)) {
      skirting(side, from, door.span[0] - 0.05);
      from = door.span[1] + 0.05;
    }
    skirting(side, from, Z[1]);
  }
}

function skylight(kit: Kit) {
  const { x, z, rise } = SKY;
  const w = x[1] - x[0];
  const d = z[1] - z[0];
  const top = H + rise;
  kit.quad('plaster', [x[0], H, z[1]], [0, 0, -d], [0, rise, 0]);
  kit.quad('plaster', [x[1], H, z[0]], [0, 0, d], [0, rise, 0]);
  kit.quad('plaster', [x[0], H, z[0]], [w, 0, 0], [0, rise, 0]);
  kit.quad('plaster', [x[1], H, z[1]], [-w, 0, 0], [0, rise, 0]);
  kit.quad('sky', [x[0], top, z[0]], [w, 0, 0], [0, 0, d], { tag: 'zenith' });
  for (let i = 1; i < 6; i++)
    kit.box('steel', [w, 0.05, 0.035], [(x[0] + x[1]) / 2, top - 0.05, z[0] + (d * i) / 6]);
  // evening sky, and a warm line of light hidden in the reveal
  kit.light(
    '#a4bddd',
    1.25,
    [(x[0] + x[1]) / 2, top - 0.06, (z[0] + z[1]) / 2],
    [w, 0, 0],
    [0, 0, d]
  );
  for (const side of [0, 1]) {
    const at = side ? X[1] - 0.09 : 0.09;
    kit.box('steel', [0.05, 0.035, 8.2], [at, H - 0.035, 4.5]);
    kit.quad('lamp', [at - 0.018, H - 0.036, 0.45], [0.036, 0, 0], [0, 0, 8.1]);
    // washes down the wall, brightest at the top
    kit.light('#ffd9ae', 11, [at, H - 0.05, 4.5], [0.04, 0, 0], [0, 0, 8.1], 1.5);
  }
}

/** Steel lining; closed rooms get a door leaf, the workshop stays open. */
function entrance(kit: Kit, door: Door) {
  const { span, height: h, side, room } = door;
  const w = span[1] - span[0];
  const mid = (span[0] + span[1]) / 2;
  const place: Record<Door['side'], [Vec3, number]> = {
    W: [[X[0], 0, mid], 90],
    E: [[X[1], 0, mid], -90],
    S: [[mid, 0, Z[1]], 180],
  };
  // local frame: x along the wall, +z into the hall
  kit.at(...place[side], () => {
    const t = 0.03;
    const deep = WALL + 0.03;
    const back = -WALL / 2 + 0.005;
    kit.box('steel', [t, h, deep], [-w / 2 + t / 2, 0, back]);
    kit.box('steel', [t, h, deep], [w / 2 - t / 2, 0, back]);
    kit.box('steel', [w, t, deep], [0, h - t, back]);
    kit.box('steel', [w, 0.012, deep], [0, 0, back]);
    if (roomById(room).open) return;
    const leaf = w - 2 * t - 0.008;
    kit.box('oakDark', [leaf, h - t - 0.012, 0.045], [0, 0.012, -0.055], { across: false });
    if (room === 'briefkasten') {
      // front door: tall narrow pane with the night outside
      kit.box('steel', [0.2, 1.62, 0.052], [0.22, 0.36, -0.054]);
      kit.box('glass', [0.16, 1.58, 0.058], [0.22, 0.38, -0.054]);
    }
    kit.box('steelLight', [0.022, 1.1, 0.022], [-leaf / 2 + 0.09, 0.55, 0.012], { bevel: 0.006 });
    for (const y of [0.7, 1.48])
      kit.box('steelLight', [0.014, 0.014, 0.04], [-leaf / 2 + 0.09, y, -0.012]);
  });
  sign(kit, door);
}

/** Sign that stands out from the wall, readable from both ends of the hall. */
function sign(kit: Kit, { room, side, span, height }: Door) {
  if (side === 'S') {
    kit.box('steel', [0.98, 0.2, 0.02], [1.5, height + 0.14, Z[1] - 0.02]);
    kit.panel('label', [0.94, 0.17], [1.5, height + 0.24, Z[1] - 0.032], {
      turn: 180,
      tag: `sign:${room}`,
    });
    kit.light('#ffe6c8', 5, [1.5, height + 0.62, Z[1] - 0.2], [0.5, 0, 0], [0, 0.02, 0.03], 1);
    return;
  }
  const east = side === 'E';
  const reach = 0.66;
  const x = east ? X[1] - 0.05 - reach / 2 : 0.05 + reach / 2;
  // on the entrance side of the door, so it can be read while walking up to it
  const z = span[1] + 0.12;
  const y = 2.12;
  kit.box('steel', [reach, 0.22, 0.026], [x, y, z], { bevel: 0.004 });
  kit.box('steel', [0.03, 0.05, 0.05], [east ? X[1] - 0.02 : 0.02, y + 0.085, z]);
  kit.box('steel', [0.05, 0.012, 0.012], [east ? X[1] - 0.025 : 0.025, y + 0.104, z]);
  const face: [number, number] = [reach - 0.02, 0.2];
  kit.panel('label', face, [x, y + 0.11, z + 0.0145], { tag: `sign:${room}` });
  kit.panel('label', face, [x, y + 0.11, z - 0.0145], { turn: 180, tag: `sign:${room}` });
}

function logoWall(kit: Kit) {
  const z = Z[0];
  // vertical slats left and right of the screen
  for (let i = 0; i < 44; i++) {
    const x = 0.05 + i * 0.0675;
    kit.box('oakDark', [0.036, H - 0.02, 0.04], [x, 0, z + 0.02]);
  }
  const y = 0.92;
  kit.box('black', [2.34, 1.3, 0.05], [1.5, y, z + 0.085], { bevel: 0.006 });
  kit.panel('screen', [2.3, 1.2585], [1.5, y + 0.65, z + 0.1115], { tag: 'logo' });
  kit.panel('label', [1.94, 0.2652], [1.5, 2.52, z + 0.062], { tag: 'greeting' });
  // glow of the screen on floor and walls, and two spots for the lettering
  kit.light('#c9d6e2', 0.35, [1.5, y + 0.65, z + 0.13], [2.2, 0, 0], [0, 1.1, 0]);
}

function furniture(kit: Kit) {
  // directory next to the front door
  kit.at([X[0], 0, 7.95], 90, () => {
    kit.box('steel', [0.86, 1.24, 0.022], [0, 0.92, 0.024], { bevel: 0.003 });
    kit.panel('label', [0.82, 1.2], [0, 1.54, 0.0365], { tag: 'directory' });
    kit.box('steel', [0.86, 0.03, 0.07], [0, 2.2, 0.05]);
    kit.quad('lamp', [-0.4, 2.198, 0.05], [0.8, 0, 0], [0, 0, 0.022]);
    kit.light('#ffe6c8', 9, [0, 2.19, 0.075], [0.8, 0, 0], [0, -0.008, 0.02], 0);
  });
  // floating console on the west wall
  kit.at([X[0], 0, 3.75], 90, () => {
    kit.box('oak', [1.9, 0.045, 0.3], [0, 0.78, 0.15], { bevel: 0.004 });
    kit.box('steel', [1.84, 0.03, 0.26], [0, 0.75, 0.14]);
    kit.box('oak', [1.9, 0.2, 0.28], [0, 0.5, 0.14], { bevel: 0.004 });
    kit.box('steel', [0.006, 0.18, 0.284], [0, 0.51, 0.141]);
    // bowl, books and a small lamp
    kit.lathe(
      'slate',
      [
        [0, 0.004],
        [0.06, 0.004],
        [0.075, 0.02],
        [0.14, 0.075],
        [0.134, 0.075],
        [0.07, 0.026],
        [0, 0.018],
      ],
      [-0.52, 0.825, 0.15]
    );
    let y = 0.825;
    for (const [s, w, h, t] of [
      ['petrol', 0.27, 0.03, 4],
      ['paper', 0.25, 0.022, -7],
      ['rust', 0.23, 0.028, 9],
    ] as const) {
      kit.box(s, [w, h, 0.19], [0.16, y, 0.15], { turn: t, bevel: 0.003 });
      y += h;
    }
    kit.cylinder('black', [0.07, 0.07, 0.014], [0.7, 0.825, 0.15]);
    kit.cylinder('black', [0.006, 0.006, 0.26], [0.7, 0.839, 0.15]);
    kit.lathe(
      'black',
      [
        [0.095, 0],
        [0.06, 0.12],
        [0.012, 0.14],
        [0, 0.14],
      ],
      [0.7, 1.08, 0.15]
    );
    kit.cylinder('lamp', [0.03, 0.03, 0.03], [0.7, 1.1, 0.15]);
    kit.light('#ffcf98', 26, [0.7, 1.078, 0.15], [0.1, 0, 0], [0, 0, 0.1], 0.6);
  });
  kit.block([0, 0.32], [2.8, 4.7]);
  // coat rail and bench on the east wall by the front door
  kit.at([X[1], 0, 8.2], -90, () => {
    kit.box('oak', [1.1, 0.045, 0.36], [0, 0.42, 0.2], { bevel: 0.004 });
    for (const x of [-0.48, 0.48]) {
      kit.box('steel', [0.03, 0.42, 0.03], [x, 0, 0.06]);
      kit.box('steel', [0.03, 0.42, 0.03], [x, 0, 0.34]);
      kit.box('steel', [0.03, 0.03, 0.25], [x, 0.39, 0.2]);
    }
    kit.box('oak', [1.1, 0.09, 0.025], [0, 1.66, 0.014], { bevel: 0.003 });
    for (let i = 0; i < 5; i++)
      kit.cylinder('steel', [0.012, 0.016, 0.07], [-0.44 + i * 0.22, 1.7, 0.026], {
        tilt: [80, 0, 0],
        segments: 16,
      });
  });
  kit.block([2.62, 3], [7.62, 8.78]);
  // runner
  kit.box('linen', [0.95, 0.008, 4.4], [1.5, 0, 4.6], { bevel: 0.003 });
}
