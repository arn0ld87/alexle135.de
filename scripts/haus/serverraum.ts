/** Server room: two racks, cable tray, and a desk with the machines that are used every day. */
import { DOORS, roomById } from '../../src/haus/plan';
import { RACK, rackUnit } from '../../src/haus/stations';
import type { Kit, Vec3 } from './kit';
import { loftBoxes, roundRect } from './shapes';
import { ceiling, floor, wall } from './shell';

const { x: X, z: Z, h: H } = roomById('serverraum').bounds;
const DOOR = DOORS.find((door) => door.room === 'serverraum')!;
const U = RACK.unit;
/** 19 inches: outer width of a front panel. */
const PANEL = 0.4826;
const DEPTH = 0.9;
/** Front of the devices in the frame of a rack, which starts at the wall. */
const FRONT = RACK.x - X[0] - 0.05;

export function buildServerraum(kit: Kit) {
  shell(kit);
  kit.at([X[0] + 0.05, 0, RACK.z], 90, () => {
    frame(kit);
    devices(kit);
  });
  kit.at([X[0] + 0.05, 0, RACK.z + 0.62], 90, () => {
    frame(kit);
    meshDoor(kit);
  });
  kit.block([X[0], X[0] + 0.98], [RACK.z - 0.32, RACK.z + 0.94]);
  tray(kit);
  kit.at([-2.05, 0, Z[0]], 0, () => desk(kit));
  kit.block([-2.95, -1.15], [Z[0], Z[0] + 0.72]);
  kit.at([-1.35, 0, Z[1]], 180, () => extinguisher(kit));
  kit.at([-2.75, 2.28, Z[1]], 180, () => cooler(kit));
  lamps(kit);
}

function shell(kit: Kit) {
  floor(kit, 'tile', X, Z);
  // joints of the raised floor
  for (let x = X[0] + 0.6; x < X[1]; x += 0.6)
    kit.quad('black', [x, 0.0012, Z[1]], [0.004, 0, 0], [0, 0, Z[0] - Z[1]]);
  for (let z = Z[0] + 0.55; z < Z[1]; z += 0.6)
    kit.quad('black', [X[0], 0.0012, z + 0.004], [X[1] - X[0], 0, 0], [0, 0, -0.004]);
  // perforated tiles let cold air up in front of the racks
  for (const z of [1.15, 1.75]) {
    const holes: [number, number][][] = [];
    for (let i = 0; i < 16; i++)
      for (let k = 0; k < 4; k++) {
        const [x, y] = [0.05 + i * 0.0325, 0.045 + k * 0.133];
        holes.push([
          [x, y],
          [x, y + 0.11],
          [x + 0.014, y + 0.11],
          [x + 0.014, y],
        ]);
      }
    kit.quad('black', [-3.2, 0.001, z + 0.6], [0.6, 0, 0], [0, 0, -0.6]);
    const edge: [number, number][] = [
      [0.004, 0.004],
      [0.596, 0.004],
      [0.596, 0.596],
      [0.004, 0.596],
    ];
    kit.extrude('steelLight', edge, 0.003, [-3.2, 0.002, z + 0.6], { tilt: [-90, 0, 0], holes });
  }
  wall(kit, { chart: 's-n', surface: 'concrete', faces: 'S', at: Z[0], span: X, height: H });
  wall(kit, { chart: 's-w', surface: 'concreteDark', faces: 'E', at: X[0], span: Z, height: H });
  wall(kit, { chart: 's-s', surface: 'concrete', faces: 'N', at: Z[1], span: X, height: H });
  wall(kit, {
    chart: 's-e',
    surface: 'concrete',
    faces: 'W',
    at: X[1],
    span: Z,
    height: H,
    openings: [{ span: DOOR.span, y: [0, DOOR.height] }],
  });
  ceiling(kit, 'ceiling', X, Z, H);
}

const plate = (kit: Kit, id: string, y: number) => {
  unit(kit, y, 1);
  kit.panel('label', [0.4, 0.0364], [0, y + U / 2, FRONT + 0.0025], { tag: `plate:${id}` });
};

/** Blank front over `units` rack units with its four screws. */
function unit(kit: Kit, y: number, units: number, surface: 'black' | 'steel' = 'black') {
  kit.box(surface, [PANEL, units * U - 0.001, 0.0025], [0, y + 0.0005, FRONT], { bevel: 0.0008 });
  for (const s of [-1, 1])
    for (const v of units > 1 ? [0.5, units - 0.5] : [0.5])
      kit.cylinder('steelLight', [0.0042, 0.0042, 0.002], [s * 0.2325, y + v * U, FRONT + 0.002], {
        tilt: [90, 0, 0],
        segments: 12,
      });
}

/** 42 units high, 600 wide: posts, panels and square-holed rails. */
function frame(kit: Kit) {
  const [w, h] = [0.6, RACK.base + 42 * U + 0.05];
  kit.box('steel', [w, 0.05, DEPTH], [0, 0.03, DEPTH / 2]);
  kit.box('steel', [w, 0.045, DEPTH], [0, h - 0.045, DEPTH / 2], { bevel: 0.004 });
  for (const s of [-1, 1]) {
    kit.box('steel', [0.002, h - 0.08, DEPTH - 0.02], [s * 0.298, 0.05, DEPTH / 2]);
    for (const z of [0.02, DEPTH - 0.02])
      kit.box('steel', [0.04, h - 0.06, 0.04], [s * 0.28, 0.05, z], { bevel: 0.003 });
    for (const z of [0.12, 0.85])
      kit.cylinder('black', [0.024, 0.018, 0.03], [s * 0.26, 0, z], { segments: 16 });
    // mounting rail, three square holes per unit
    const holes: [number, number][][] = [];
    for (let n = 0; n < 42; n++)
      for (const at of [0.0063, 0.0222, 0.0381]) {
        const y = n * U + at;
        holes.push([
          [-0.0046, y - 0.0046],
          [-0.0046, y + 0.0046],
          [0.0046, y + 0.0046],
          [0.0046, y - 0.0046],
        ]);
      }
    const rail: [number, number][] = [
      [-0.0125, 0],
      [0.0125, 0],
      [0.0125, 42 * U],
      [-0.0125, 42 * U],
    ];
    kit.extrude('steelLight', rail, 0.002, [s * 0.2325, RACK.base, FRONT - 0.003], { holes });
  }
  kit.box('black', [w - 0.02, h - 0.1, 0.004], [0, 0.06, 0.03]);
}

function devices(kit: Kit) {
  const y = rackUnit;
  // tailnet: patch panel, cable guide, switch
  patchPanel(kit, y(36));
  unit(kit, y(35), 1);
  for (const x of [-0.18, -0.06, 0.06, 0.18])
    kit.tube(
      'black',
      [
        [x, y(35) + 0.008, FRONT],
        [x, y(35) + 0.006, FRONT + 0.05],
        [x, y(35) + 0.038, FRONT + 0.05],
        [x, y(35) + 0.036, FRONT],
      ],
      0.0025
    );
  networkSwitch(kit, y(34));
  patchCables(kit, y(36), y(34));
  plate(kit, 'tailnet', y(33));
  unit(kit, y(31), 2);
  // name server on a shelf
  tray1u(kit, y(28));
  singleBoard(kit, [-0.07, y(28) + 0.003, FRONT - 0.075]);
  plate(kit, 'dns', y(27));
  unit(kit, y(25), 2);
  server(kit, y(24));
  plate(kit, 'vps', y(23));
  unit(kit, y(21), 2);
  // small office computer
  tray1u(kit, y(17));
  officePc(kit, [0, y(17) + 0.003, FRONT - 0.17]);
  plate(kit, 'proxmox', y(16));
  for (const n of [10, 13]) vents(kit, y(n), 3);
  unit(kit, y(7), 3);
  battery(kit, y(3));
  unit(kit, y(1), 2);
}

/** Row of openings for RJ45 plugs: two blocks of twelve. */
const ports = (rows: number, y0: number) => {
  const list: { x: number; y: number; up: boolean }[] = [];
  const columns = 24 / rows;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < columns; i++)
      list.push({
        x:
          rows === 1
            ? -0.2 + i * 0.0166 + Math.floor(i / 6) * 0.006
            : -0.19 + i * 0.0152 + Math.floor(i / 6) * 0.008,
        y: y0 + r * 0.0165,
        up: rows > 1 && r === 1,
      });
  return list;
};

const jack = (x: number, y: number, up: boolean): [number, number][] => {
  const [w, h, n, k] = [0.0058, 0.0084, 0.003, 0.0022];
  const f = up ? -1 : 1;
  const points: [number, number][] = [
    [-w, -h / 2],
    [-w, h / 2],
    [-n, h / 2],
    [-n, h / 2 + k],
    [n, h / 2 + k],
    [n, h / 2],
    [w, h / 2],
    [w, -h / 2],
  ];
  const shape = points.map(([a, b]): [number, number] => [x + a, y + f * b]);
  return up ? shape.reverse() : shape;
};

function face(
  kit: Kit,
  y: number,
  surface: 'black' | 'steel' | 'steelLight',
  list: ReturnType<typeof ports>
) {
  const outline: [number, number][] = [
    [-PANEL / 2, 0.0005],
    [PANEL / 2, 0.0005],
    [PANEL / 2, U - 0.0005],
    [-PANEL / 2, U - 0.0005],
  ];
  kit.extrude(surface, outline, 0.012, [0, y, FRONT - 0.004], {
    holes: list.map((port) => jack(port.x, port.y, port.up)),
  });
  kit.quad('black', [-0.22, y, FRONT - 0.0095], [0.44, 0, 0], [0, U, 0]);
  // eight contacts in every jack
  for (const { x, y: v, up } of list)
    kit.quad(
      'gold',
      [x - 0.004, y + v + (up ? 0.001 : -0.004), FRONT - 0.0085],
      [0.008, 0, 0],
      [0, 0.003, 0]
    );
}

function patchPanel(kit: Kit, y: number) {
  face(kit, y, 'black', ports(1, 0.018));
  for (const { x } of ports(1, 0.018))
    kit.quad('greyLight', [x - 0.0055, y + 0.031, FRONT + 0.0023], [0.011, 0, 0], [0, 0.006, 0]);
}

function networkSwitch(kit: Kit, y: number) {
  kit.box('steel', [0.44, U - 0.003, 0.28], [0, y + 0.0015, FRONT - 0.15]);
  const list = ports(2, 0.0135);
  face(kit, y, 'steelLight', list);
  for (const { x, up } of list)
    kit.quad(
      up ? 'accent' : 'lampCool',
      [x - 0.004, y + (up ? 0.0395 : 0.0035), FRONT + 0.0022],
      [0.0022, 0, 0],
      [0, 0.0013, 0]
    );
  for (let i = 0; i < 4; i++) {
    kit.box('black', [0.0138, 0.0095, 0.002], [0.05 + i * 0.019, y + 0.017, FRONT + 0.0015]);
    kit.box('zinc', [0.0155, 0.0112, 0.0014], [0.05 + i * 0.019, y + 0.0161, FRONT + 0.0012]);
  }
  kit.quad('accent', [0.2, y + 0.02, FRONT + 0.0022], [0.004, 0, 0], [0, 0.004, 0]);
}

/** Short cables from the panel down into the switch, each with a plug and strain relief. */
function patchCables(kit: Kit, top: number, bottom: number) {
  const from = ports(1, 0.018);
  const to = ports(2, 0.0135);
  const colours = ['petrol', 'greyLight', 'petrol', 'petrol', 'black', 'greyLight'] as const;
  for (let i = 0; i < 24; i += 1) {
    if (i % 5 === 3) continue;
    const a = from[i];
    const b = to[(i % 12) + (i < 12 ? 12 : 0)];
    const [p, q]: Vec3[] = [
      [a.x, top + a.y, FRONT + 0.002],
      [b.x, bottom + b.y, FRONT + 0.002],
    ];
    const colour = colours[i % 6];
    for (const [x, y, z] of [p, q]) {
      kit.box('glass', [0.0112, 0.0078, 0.012], [x, y - 0.0039, z + 0.003]);
      kit.cylinder(colour, [0.0042, 0.0032, 0.016], [x, y, z + 0.009], {
        tilt: [90, 0, 0],
        segments: 8,
      });
    }
    const out = 0.05 + (i % 4) * 0.007;
    kit.tube(
      colour,
      [
        [p[0], p[1], p[2] + 0.024],
        [p[0], p[1] - 0.01, p[2] + out],
        [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.006, p[2] + out + 0.012],
        [q[0], q[1] + 0.012, q[2] + out],
        [q[0], q[1], q[2] + 0.024],
      ],
      0.0026,
      { steps: 18 }
    );
  }
}

function tray1u(kit: Kit, y: number) {
  kit.box('steel', [0.44, 0.0025, 0.4], [0, y, FRONT - 0.2]);
  for (const s of [-1, 1]) {
    kit.box('steel', [0.0025, 0.035, 0.4], [s * 0.2195, y, FRONT - 0.2]);
    kit.box('steel', [0.022, U - 0.002, 0.0025], [s * 0.23, y, FRONT]);
  }
  kit.box('steel', [0.44, 0.012, 0.0025], [0, y - 0.0095, FRONT]);
}

/** Single-board computer without a case: 85 x 56 mm, ports towards the visitor. */
function singleBoard(kit: Kit, at: Vec3) {
  kit.at(at, 90, () => {
    for (const [x, z] of [
      [-0.039, -0.0245],
      [-0.039, 0.0245],
      [0.019, -0.0245],
      [0.019, 0.0245],
    ])
      kit.cylinder('brass', [0.0028, 0.0028, 0.008], [x, 0, z], { segments: 6 });
    const board = roundRect(0.085, 0.056, 0.003, 3);
    kit.extrude('pcb', board, 0.0015, [0, 0.0088, 0], { tilt: [90, 0, 0] });
    const top = 0.0095;
    // USB and network sockets at the end facing out (-x in this frame is towards the visitor)
    for (const z of [-0.019, 0]) {
      kit.box('zinc', [0.0175, 0.016, 0.0132], [-0.036, top, z], { bevel: 0.0006 });
      for (const y of [0.0022, 0.0092]) {
        kit.box('black', [0.0006, 0.0048, 0.0112], [-0.0448, top + y, z]);
        kit.box('petrol', [0.0007, 0.0016, 0.0095], [-0.0449, top + y + 0.0022, z]);
      }
    }
    kit.box('zinc', [0.021, 0.0135, 0.016], [-0.0345, top, 0.0185], { bevel: 0.0006 });
    kit.box('black', [0.0006, 0.0085, 0.0118], [-0.0452, top + 0.002, 0.0185]);
    kit.box('zinc', [0.015, 0.0012, 0.015], [0.003, top, -0.001]);
    kit.box('black', [0.012, 0.0011, 0.012], [-0.0155, top, -0.001]);
    // heat sink with fins
    kit.box('steelLight', [0.0145, 0.0018, 0.0145], [0.003, top + 0.0012, -0.001]);
    for (let i = 0; i < 7; i++)
      kit.box('steelLight', [0.001, 0.006, 0.0145], [-0.0036 + i * 0.0022, top + 0.003, -0.001]);
    // 2 x 20 pins
    kit.box('black', [0.051, 0.0025, 0.005], [0.0065, top, -0.0245]);
    for (let i = 0; i < 20; i++)
      for (const z of [-0.0258, -0.0232])
        kit.box('gold', [0.0007, 0.006, 0.0007], [-0.0177 + i * 0.00254, top + 0.0025, z]);
    for (const [x, w] of [
      [0.0315, 0.009],
      [0.018, 0.0072],
      [0.0045, 0.0072],
    ])
      kit.box('zinc', [w, 0.0032, 0.0075], [x, top, 0.0245], { bevel: 0.0008 });
    kit.box('accent', [0.0016, 0.0008, 0.001], [0.0395, top, 0.012]);
    kit.box('black', [0.004, 0.0055, 0.022], [0.024, top, 0.008]);
    // network cable and power
    kit.box('glass', [0.012, 0.0078, 0.0112], [-0.0505, top + 0.0024, 0.0185]);
    kit.tube(
      'petrol',
      [
        [-0.056, top + 0.006, 0.0185],
        [-0.074, top + 0.006, 0.0205],
        [-0.072, top - 0.002, 0.06],
        [-0.02, top - 0.004, 0.1],
        [0.08, top - 0.004, 0.13],
        [0.2, top - 0.003, 0.14],
      ],
      0.0026,
      { steps: 40 }
    );
    kit.tube(
      'black',
      [
        [0.0315, top + 0.0016, 0.028],
        [0.0315, top + 0.0016, 0.045],
        [0.05, top - 0.004, 0.075],
        [0.2, top - 0.004, 0.09],
      ],
      0.0019,
      { steps: 30 }
    );
  });
}

/** Server of one unit: drive carriers, vents and a small control panel. */
function server(kit: Kit, y: number) {
  const h = U - 0.0015;
  kit.box('steel', [0.44, h, 0.68], [0, y + 0.0008, FRONT - 0.345]);
  for (const s of [-1, 1]) {
    kit.box('steelLight', [0.0215, h, 0.016], [s * 0.2305, y + 0.0008, FRONT + 0.003], {
      bevel: 0.002,
    });
    kit.box('black', [0.008, 0.022, 0.005], [s * 0.2305, y + 0.011, FRONT + 0.01], {
      bevel: 0.002,
    });
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.168 + i * 0.1005;
    const [w, z] = [0.098, FRONT + 0.0015];
    kit.box('black', [w, 0.0262, 0.012], [x, y + 0.0045, z], { bevel: 0.0015 });
    // honeycomb of the carrier, as three rows of slots
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 9; c++)
        kit.box(
          'grey',
          [0.0048, 0.0042, 0.0008],
          [x - 0.036 + c * 0.0068 + (r % 2) * 0.0034, y + 0.0085 + r * 0.0062, z + 0.006]
        );
    kit.box('steelLight', [0.012, 0.022, 0.004], [x + 0.038, y + 0.0066, z + 0.0062], {
      bevel: 0.0015,
    });
    kit.quad('accent', [x + 0.0275, y + 0.024, z + 0.0065], [0.0022, 0, 0], [0, 0.0022, 0]);
  }
  for (let i = 0; i < 38; i++)
    kit.box('black', [0.0072, 0.0052, 0.001], [-0.2 + i * 0.0106, y + 0.0345, FRONT - 0.0044]);
  kit.cylinder('steelLight', [0.0042, 0.0042, 0.003], [0.2, y + 0.031, FRONT - 0.005], {
    tilt: [90, 0, 0],
    segments: 20,
  });
  kit.quad('accent', [0.198, y + 0.02, FRONT - 0.0045], [0.004, 0, 0], [0, 0.0018, 0]);
}

/** Compact office computer lying on its side: 290 x 93 mm. */
function officePc(kit: Kit, at: Vec3) {
  kit.at(at, 0, () => {
    const [w, h, d] = [0.34, 0.093, 0.3];
    kit.box('black', [w, h, d], [0, 0.004, 0], { bevel: 0.003 });
    const z = d / 2;
    kit.box('black', [w - 0.004, h - 0.004, 0.012], [0, 0.006, z + 0.004], { bevel: 0.004 });
    // slotted front with disc drive, sockets and switch
    for (let i = 0; i < 26; i++)
      kit.box('grey', [0.0022, 0.05, 0.0015], [-0.155 + i * 0.0065, 0.016, z + 0.0102]);
    kit.box('steel', [0.128, 0.0125, 0.002], [0.09, 0.075, z + 0.0095], { bevel: 0.001 });
    kit.box('grey', [0.008, 0.0035, 0.0025], [0.146, 0.078, z + 0.0103]);
    for (const x of [0.045, 0.063]) {
      kit.box('zinc', [0.0135, 0.0062, 0.0016], [x, 0.052, z + 0.0095]);
      kit.box('black', [0.0115, 0.0042, 0.0018], [x, 0.053, z + 0.0097]);
    }
    kit.cylinder('steelLight', [0.0036, 0.0036, 0.002], [0.081, 0.055, z + 0.0095], {
      tilt: [90, 0, 0],
      segments: 18,
    });
    kit.cylinder('black', [0.002, 0.002, 0.0024], [0.081, 0.055, z + 0.0095], {
      tilt: [90, 0, 0],
      segments: 14,
    });
    kit.cylinder('steelLight', [0.0085, 0.0085, 0.0022], [0.14, 0.055, z + 0.0095], {
      tilt: [90, 0, 0],
      segments: 28,
    });
    kit.quad('accent', [0.1385, 0.0545, z + 0.0122], [0.003, 0, 0], [0, 0.0012, 0]);
    for (const [x, q] of [
      [-0.14, 0.12],
      [0.14, 0.12],
    ])
      kit.cylinder('rubber', [0.009, 0.009, 0.004], [x, 0, q], { segments: 16 });
  });
}

function vents(kit: Kit, y: number, units: number) {
  const holes: [number, number][][] = [];
  for (let i = 0; i < 30; i++)
    for (let r = 0; r < units; r++) {
      const [x, v] = [-0.2 + i * 0.0135, 0.008 + r * U];
      holes.push([
        [x, v],
        [x, v + 0.029],
        [x + 0.0075, v + 0.029],
        [x + 0.0075, v],
      ]);
    }
  const h = units * U - 0.001;
  const outline: [number, number][] = [
    [-PANEL / 2, 0],
    [PANEL / 2, 0],
    [PANEL / 2, h],
    [-PANEL / 2, h],
  ];
  kit.extrude('black', outline, 0.002, [0, y + 0.0005, FRONT], { holes });
}

/** Battery backup of four units with a display. */
function battery(kit: Kit, y: number) {
  const h = 4 * U - 0.002;
  kit.box('steel', [0.44, h, 0.6], [0, y + 0.001, FRONT - 0.31]);
  kit.box('black', [PANEL, h, 0.03], [0, y + 0.001, FRONT + 0.008], { bevel: 0.006 });
  for (let i = 0; i < 9; i++)
    kit.box('steel', [0.42, 0.006, 0.004], [0, y + 0.012 + i * 0.0075, FRONT + 0.022], {
      bevel: 0.0015,
    });
  kit.box('steelLight', [0.11, 0.062, 0.003], [0, y + 0.095, FRONT + 0.022], { bevel: 0.0012 });
  kit.box('glass', [0.1, 0.052, 0.003], [0, y + 0.1, FRONT + 0.0228]);
  for (let i = 0; i < 5; i++)
    kit.quad(
      'accent',
      [-0.034 + i * 0.0145, y + 0.113, FRONT + 0.0264],
      [0.0105, 0, 0],
      [0, 0.008 + i * 0.004, 0]
    );
  for (let i = 0; i < 3; i++)
    kit.cylinder(
      'steelLight',
      [0.0045, 0.0045, 0.003],
      [0.075 + i * 0.016, y + 0.125, FRONT + 0.0225],
      { tilt: [90, 0, 0], segments: 18 }
    );
}

/** Perforated steel door with a swing handle; dark sheets with rows of small holes. */
function meshDoor(kit: Kit) {
  const h = 42 * U + 0.06;
  const z = DEPTH + 0.008;
  const y0 = 0.085;
  const holes: [number, number][][] = [];
  for (let r = 0; r < 62; r++)
    for (let c = 0; c < 15; c++) {
      const [x, y] = [-0.232 + c * 0.0318 + (r % 2) * 0.0159, 0.045 + r * 0.0288];
      if (x > 0.234) continue;
      const k = 0.0105;
      holes.push(
        Array.from({ length: 6 }, (_, i): [number, number] => {
          const a = -(i * Math.PI) / 3 + Math.PI / 6;
          return [x + Math.cos(a) * k, y + Math.sin(a) * k];
        })
      );
    }
  const outline: [number, number][] = [
    [-0.294, 0],
    [0.294, 0],
    [0.294, h],
    [-0.294, h],
  ];
  kit.extrude('steel', outline, 0.0025, [0, y0, z], { holes });
  for (const s of [-1, 1])
    kit.box('steel', [0.03, h, 0.018], [s * 0.279, y0, z + 0.002], { bevel: 0.003 });
  for (const y of [0, h - 0.03])
    kit.box('steel', [0.53, 0.03, 0.018], [0, y0 + y, z + 0.002], { bevel: 0.003 });
  kit.box('black', [0.024, 0.19, 0.016], [0.279, 0.98, z + 0.018], { bevel: 0.006 });
  kit.box('steelLight', [0.014, 0.13, 0.008], [0.279, 0.995, z + 0.029], { bevel: 0.003 });
  kit.cylinder('steelLight', [0.006, 0.006, 0.003], [0.279, 1.148, z + 0.026], {
    tilt: [90, 0, 0],
    segments: 20,
  });
}

/** Wire tray under the ceiling with the bundles that run down into the racks. */
function tray(kit: Kit) {
  const [y, z] = [2.42, RACK.z + 0.06];
  const [from, to] = [X[0] + 0.02, X[1] - 0.02];
  const wire = 0.0026;
  for (const [dy, dz] of [
    [0, -0.15],
    [0, -0.05],
    [0, 0.05],
    [0, 0.15],
    [0.03, -0.15],
    [0.06, -0.15],
    [0.03, 0.15],
    [0.06, 0.15],
  ])
    kit.cylinder('zinc', [wire, wire, to - from], [from, y + dy, z + dz], {
      tilt: [0, 0, -90],
      segments: 6,
    });
  for (let x = from + 0.05; x < to; x += 0.1) {
    kit.cylinder('zinc', [wire, wire, 0.3], [x, y - 0.004, z - 0.15], {
      tilt: [90, 0, 0],
      segments: 6,
    });
    for (const s of [-1, 1])
      kit.cylinder('zinc', [wire, wire, 0.066], [x, y - 0.004, z + s * 0.154], { segments: 6 });
  }
  for (const x of [-3.4, -1.9, -0.6]) {
    for (const s of [-1, 1])
      kit.cylinder('steelLight', [0.004, 0.004, H - y], [x, y - 0.01, z + s * 0.17], {
        segments: 8,
      });
    kit.box('steel', [0.035, 0.02, 0.38], [x, y - 0.026, z]);
  }
  const strands = ['petrol', 'black', 'greyLight', 'petrol', 'slate', 'black', 'petrol'] as const;
  strands.forEach((colour, i) => {
    const dz = -0.09 + i * 0.026;
    const level = y + 0.008 + (i % 2) * 0.005;
    kit.tube(
      colour,
      [
        [to, level, z + dz],
        [-1.6, level, z + dz + 0.012],
        [-3.0, level, z + dz - 0.008],
        [-3.75, level, z + dz * 0.8],
        [-3.98, level - 0.08, z - 0.03 + dz * 0.4],
        [-4.0, 2.05, z - 0.06 + dz * 0.4],
        [-4.0, 1.85, z - 0.06 + dz * 0.4],
      ],
      0.0055,
      { steps: 46 }
    );
  });
}

function desk(kit: Kit) {
  const [w, d, top] = [1.7, 0.7, 0.74];
  kit.box('oak', [w, 0.028, d], [0, top - 0.028, d / 2], { bevel: 0.004 });
  for (const s of [-1, 1]) {
    for (const z of [0.05, d - 0.05])
      kit.box('steel', [0.04, top - 0.028, 0.04], [s * (w / 2 - 0.05), 0, z]);
    kit.box('steel', [0.04, 0.04, d - 0.14], [s * (w / 2 - 0.05), top - 0.068, d / 2]);
  }
  kit.box('steel', [w - 0.14, 0.05, 0.02], [0, top - 0.08, 0.06]);
  kit.at([-0.18, top, 0.27], 0, () => allInOne(kit));
  kit.at([-0.18, top, 0.52], 0, () => keyboard(kit));
  kit.at([0.13, top, 0.53], 8, () => mouse(kit));
  kit.at([0.52, top, 0.42], -14, () => laptop(kit));
  kit.at([1.0, 0, 0.36], 0, () => tower(kit));
  kit.block([-1.2, -0.92], [0, 0.6]);
}

/** Desktop computer in one piece: 27 inch class, 650 x 516 mm, aluminium foot. */
function allInOne(kit: Kit) {
  const [w, h] = [0.65, 0.516];
  // foot: a bent sheet
  const arm = 0.0095;
  const profile: [number, number][] = [
    [0.1, 0],
    [0.1, arm * 0.6],
    [-0.055, arm],
    [-0.072, 0.02],
    [-0.055, 0.21],
    [-0.064, 0.21],
    [-0.084, 0.018],
    [-0.066, 0],
  ];
  kit.extrude(
    'steelLight',
    profile.map(([z, y]) => [-z, y]),
    0.19,
    [0, 0, 0.02],
    { turn: 90, bevel: 0.0012 }
  );
  const front = 0.012;
  const chin = 0.098;
  const y0 = 0.135 - 0.02;
  // body: thin at the edge, swelling towards the middle of the back
  const rings: [number, number, number, number, number?][] = [
    [-0.042, 0.3, 0.2, 0.09, y0 + h / 2 - 0.03],
    [-0.034, 0.44, 0.34, 0.09, y0 + h / 2 - 0.01],
    [-0.016, 0.6, 0.47, 0.05, y0 + h / 2],
    [-0.004, w, h, 0.012, y0 + h / 2],
    [front - 0.002, w, h, 0.012, y0 + h / 2],
  ];
  kit.mesh('steelLight', loftBoxes(rings, { crease: 28 }));
  kit.box('glass', [w - 0.002, h - chin, 0.003], [0, y0 + chin - 0.001, front - 0.002], {
    bevel: 0.001,
  });
  kit.panel('screen', [0.597, 0.336], [0, y0 + chin + (h - chin) / 2, front + 0.0016], {
    tag: 'logo',
  });
}

function keyboard(kit: Kit) {
  const [w, d] = [0.279, 0.115];
  kit.box('steelLight', [w, 0.006, d], [0, 0.001, 0], { bevel: 0.0025 });
  const pitch = 0.019;
  const rows = [
    Array.from({ length: 14 }, () => 1),
    [...Array.from({ length: 13 }, () => 1), 1.4],
    [1.4, ...Array.from({ length: 12 }, () => 1), 1],
    [1.8, ...Array.from({ length: 11 }, () => 1), 1.6],
    [1.2, 1, ...Array.from({ length: 10 }, () => 1), 2.2],
    [1, 1, 1, 1.25, 5.1, 1.25, 1, 1, 1, 1],
  ];
  rows.forEach((keys, r) => {
    const total = keys.reduce((sum, k) => sum + k, 0);
    let x = -0.1355;
    for (const k of keys) {
      const width = (k / total) * 0.271;
      const deep = r === 0 ? 0.0095 : pitch - 0.0032;
      const z = r === 0 ? -0.0475 : -0.0475 + 0.0145 + (r - 1) * pitch;
      kit.cap('white', [width - 0.003, 0.0016, deep], [x + width / 2, 0.007, z], { taper: 0.97 });
      x += width;
    }
  });
}

function mouse(kit: Kit) {
  const rings: [number, number, number, number, number?][] = [
    [-0.0565, 0.03, 0.006, 0.003, 0.006],
    [-0.05, 0.05, 0.013, 0.006, 0.0085],
    [-0.025, 0.0565, 0.019, 0.009, 0.0115],
    [0.01, 0.057, 0.0205, 0.01, 0.0122],
    [0.04, 0.052, 0.0165, 0.008, 0.0102],
    [0.0565, 0.032, 0.007, 0.003, 0.0065],
  ];
  kit.mesh('white', loftBoxes(rings, { crease: 60 }));
}

/** Thin notebook, lid open: 304 x 215 x 11 mm. */
function laptop(kit: Kit) {
  const [w, d, t] = [0.304, 0.215, 0.0076];
  const slab = roundRect(w, d, 0.011, 6);
  kit.extrude('slate', slab, t, [0, t / 2 + 0.001, 0], { tilt: [90, 0, 0], bevel: 0.0012 });
  const top = t + 0.001;
  kit.box('black', [0.272, 0.0004, 0.1], [0, top, -0.034]);
  const pitch = 0.01905;
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 14; c++) {
      if (r === 4 && c > 3 && c < 9) continue;
      kit.cap(
        'black',
        [0.0162, 0.0009, 0.0158],
        [-0.1238 + c * pitch, top + 0.0004, -0.0735 + r * pitch],
        { taper: 0.97 }
      );
    }
  kit.cap(
    'black',
    [0.0915, 0.0009, 0.0158],
    [-0.1238 + 6 * pitch, top + 0.0004, -0.0735 + 4 * pitch],
    { taper: 0.99 }
  );
  kit.box('slate', [0.128, 0.0003, 0.08], [0, top, 0.06], { bevel: 0.0001 });
  kit.tipped([0, 0.0085, -d / 2 + 0.002], [-18, 0, 0], () => {
    const lid = roundRect(w, d - 0.004, 0.011, 6).map(([x, y]): [number, number] => [x, y + d / 2]);
    kit.extrude('slate', lid, 0.0038, [0, 0, -0.0019], { bevel: 0.001 });
    kit.box('glass', [w - 0.004, d - 0.01, 0.0005], [0, 0.005, 0], { bevel: 0.0002 });
    kit.panel('label', [0.287, 0.18], [0, 0.116, 0.0008], { tag: 'terminal' });
  });
}

/** Desktop tower with a mesh front, standing next to the desk. */
function tower(kit: Kit) {
  const [w, h, d] = [0.21, 0.46, 0.42];
  kit.box('steel', [w, h, d], [0, 0.02, 0], { bevel: 0.004 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) kit.box('rubber', [0.03, 0.02, 0.05], [x * 0.08, 0, z * 0.16]);
  const z = d / 2;
  const holes: [number, number][][] = [];
  for (let r = 0; r < 34; r++)
    for (let c = 0; c < 13; c++) {
      const [x, y] = [-0.084 + c * 0.0138 + (r % 2) * 0.0069, 0.03 + r * 0.0118];
      if (x > 0.086) continue;
      const k = 0.0042;
      holes.push(
        Array.from({ length: 6 }, (_, i): [number, number] => {
          const a = -(i * Math.PI) / 3;
          return [x + Math.cos(a) * k, y + Math.sin(a) * k];
        })
      );
    }
  kit.extrude(
    'black',
    roundRect(w - 0.004, h - 0.01, 0.012, 5).map(([x, y]): [number, number] => [x, y + h / 2]),
    0.004,
    [0, 0.02, z + 0.014],
    { holes }
  );
  kit.box('grey', [w - 0.02, h - 0.03, 0.002], [0, 0.03, z + 0.003]);
  // two fans behind the mesh
  for (const y of [0.15, 0.32])
    for (const r of [0.066, 0.02])
      kit.lathe(
        'black',
        [
          [r - 0.006, 0],
          [r, 0],
          [r, 0.006],
          [r - 0.006, 0.006],
          [r - 0.006, 0],
        ],
        [0, y + 0.02, z + 0.004],
        { tilt: [90, 0, 0], segments: 40 }
      );
  // window with the board behind it
  kit.box('glass', [0.003, h - 0.05, d - 0.05], [-w / 2 - 0.001, 0.045, 0]);
  for (const x of [-0.05, -0.028])
    kit.box('zinc', [0.0135, 0.002, 0.006], [x, h + 0.0195, z - 0.03]);
  kit.cylinder('steelLight', [0.009, 0.009, 0.002], [0.06, h + 0.02, z - 0.03], { segments: 28 });
  kit.lathe(
    'accent',
    [
      [0.0095, 0],
      [0.0108, 0],
      [0.0108, 0.0014],
      [0.0095, 0.0014],
    ],
    [0.06, h + 0.02, z - 0.03],
    { segments: 28 }
  );
}

/** Carbon dioxide extinguisher on a wall bracket. */
function extinguisher(kit: Kit) {
  const [y, z] = [0.72, 0.1];
  kit.box('steel', [0.05, 0.24, 0.006], [0, y + 0.18, 0.004]);
  kit.lathe(
    'rust',
    [
      [0, 0.0],
      [0.05, 0.0],
      [0.058, 0.008],
      [0.0585, 0.02],
      [0.0585, 0.36],
      [0.055, 0.395],
      [0.042, 0.425],
      [0.022, 0.44],
      [0.0185, 0.455],
      [0, 0.455],
    ],
    [0, y, z],
    { segments: 40 }
  );
  kit.box('paper', [0.075, 0.12, 0.0015], [0, y + 0.14, z + 0.0582]);
  kit.cylinder('brass', [0.015, 0.015, 0.045], [0, y + 0.452, z], { segments: 24 });
  kit.box('black', [0.018, 0.012, 0.12], [0, y + 0.5, z + 0.028], {
    tilt: [-12, 0, 0],
    bevel: 0.004,
  });
  kit.box('black', [0.018, 0.009, 0.1], [0, y + 0.474, z + 0.03], { bevel: 0.003 });
  kit.tube(
    'black',
    [
      [0.014, y + 0.47, z],
      [0.06, y + 0.475, z + 0.01],
      [0.086, y + 0.4, z + 0.02],
      [0.082, y + 0.24, z + 0.02],
    ],
    0.0075,
    { steps: 34 }
  );
  kit.lathe(
    'black',
    [
      [0.011, 0],
      [0.013, 0.05],
      [0.03, 0.17],
      [0.027, 0.17],
      [0.009, 0.05],
    ],
    [0.082, y + 0.245, z + 0.02],
    { tilt: [180, 0, 0], segments: 28 }
  );
  for (const v of [0.1, 0.32])
    kit.lathe(
      'steel',
      [
        [0.0586, 0],
        [0.0602, 0],
        [0.0602, 0.018],
        [0.0586, 0.018],
      ],
      [0, y + v, z],
      { segments: 40 }
    );
}

/** Wall unit of the cooling. */
function cooler(kit: Kit) {
  const [w, h, d] = [0.95, 0.3, 0.21];
  const side: [number, number][] = [
    [0, 0.02],
    [0.11, 0],
    [0.18, 0.035],
    [d, 0.1],
    [d, 0.25],
    [0.19, h],
    [0, h],
  ];
  kit.extrude(
    'white',
    side.map(([z, y]) => [-z, y]),
    w,
    [0, 0, 0],
    { turn: 90, bevel: 0.004 }
  );
  for (let i = 0; i < 16; i++)
    kit.box('grey', [w - 0.06, 0.0025, 0.004], [0, h + 0.0005, 0.03 + i * 0.0095]);
  kit.quad('black', [-w / 2 + 0.04, 0.004, 0.115], [w - 0.08, 0, 0], [0, 0.026, 0.062]);
  for (const t of [0.35, 0.7])
    kit.box('white', [w - 0.09, 0.0022, 0.036], [0, 0.002 + t * 0.026, 0.117 + t * 0.062], {
      tilt: [48, 0, 0],
    });
  kit.quad('accent', [w / 2 - 0.12, 0.13, d + 0.0005], [0.02, 0, 0], [0, 0.003, 0]);
}

function lamps(kit: Kit) {
  for (const z of [0.95, 2.62]) {
    const [x, y, w] = [-2.35, H - 0.07, 3];
    kit.box('steel', [w, 0.05, 0.09], [x, y + 0.02, z], { bevel: 0.003 });
    kit.quad(
      'lampCool',
      [x - w / 2 + 0.01, y + 0.0185, z - 0.036],
      [w - 0.02, 0, 0],
      [0, 0, 0.072]
    );
    kit.light('#e4eefb', 19, [x, y, z], [w - 0.02, 0, 0], [0, 0, 0.07], 0.2);
  }
  // spotlights on a rail wash the fronts of both racks
  const [rail, y] = [-2.05, H - 0.12];
  kit.box('black', [0.03, 0.03, 2.2], [rail, y + 0.09, 1.9]);
  for (const z of [1.1, 1.65, 2.2, 2.7]) {
    kit.tipped([rail, y, z], [0, 0, -42], () => {
      kit.cylinder('black', [0.034, 0.034, 0.11], [0, -0.05, 0], { segments: 28 });
      kit.cylinder('lampCool', [0.027, 0.027, 0.001], [0, -0.0512, 0], { segments: 28 });
      kit.light('#eef3fb', 420, [0, -0.054, 0], [0.05, 0, 0], [0, 0, 0.05], 5);
    });
  }
  // strip inside the open rack, so the devices are readable
  kit.at([X[0] + 0.05, 0, RACK.z], 90, () => {
    kit.quad('lampCool', [-0.22, 1.955, DEPTH - 0.012], [0.44, 0, 0], [0, 0, 0.008]);
    kit.light('#e4eefb', 30, [0, 1.95, DEPTH - 0.005], [0.44, 0, 0], [0, -0.004, 0.012], 0);
  });
}
