/**
 * Models for the projects in the workshop. Every model stands on y = 0, faces south (+z) and fits
 * into 0.56 x 0.42 m. A project picks one with `objekt` in its frontmatter; `bildtafel` is the
 * default and works for every project with a picture.
 */
import type { SurfaceName } from '../../src/haus/materials';
import { DOORS, ROOMS, type Room } from '../../src/haus/plan';
import { KitScale, type Kit, type Vec3 } from './kit';
import {
  blend,
  block,
  cut,
  ellipsoid,
  loft,
  loftBoxes,
  rod,
  roundRect,
  skin,
  type Sdf,
} from './shapes';

export const OBJECTS: Record<string, (kit: Kit) => void> = {
  bildtafel(kit) {
    kit.box('oak', [0.5, 0.34, 0.022], [0, 0.03, -0.02], { tilt: [-9, 0, 0], bevel: 0.004 });
    kit.panel('picture', [0.46, 0.2875], [0, 0.196, -0.0335], { tilt: [-9, 0, 0] });
    for (const x of [-0.15, 0.15]) {
      kit.box('steel', [0.02, 0.03, 0.16], [x, 0, 0], { bevel: 0.003 });
      kit.box('steel', [0.02, 0.05, 0.012], [x, 0.01, 0.05], { bevel: 0.003 });
    }
  },

  /** Architect's model of this very house, without its roof; built from the floor plan. */
  hausmodell(kit) {
    kit.box('oak', [0.54, 0.02, 0.41], [0, 0, 0], { bevel: 0.003 });
    kit.box('putty', [0.52, 0.003, 0.39], [0, 0.02, 0], { bevel: 0.001 });
    // everything inside is given in metres of the real plan
    const scale = 0.5 / 17.2;
    const small = new KitScale(kit, scale, [-1.2 * scale, 0.023, -6.3 * scale]);
    for (const room of ROOMS) {
      const { x, z } = room.bounds;
      const outdoors = room.id === 'briefkasten';
      small.box(
        outdoors ? 'greyLight' : room.id === 'serverraum' ? 'grey' : 'oak',
        [x[1] - x[0], 0.06, z[1] - z[0]],
        [(x[0] + x[1]) / 2, 0, (z[0] + z[1]) / 2]
      );
      if (!outdoors) modelWalls(small, room, 2.4, 0.1);
    }
    // forecourt with its low walls, canopy and beds
    small.box('white', [0.14, 0.9, 3.4], [-0.9, 0, 10.9]);
    small.box('white', [0.14, 0.9, 3.4], [3.9, 0, 10.9]);
    small.box('white', [1.85, 0.9, 0.14], [0, 0, 12.6]);
    small.box('white', [1.85, 0.9, 0.14], [3, 0, 12.6]);
    small.box('steel', [3.4, 0.14, 1.25], [2.05, 2.4, 9.8]);
    // the large pieces of furniture as plain blocks
    const blocks: [Vec3, Vec3][] = [
      [
        [6.2, 0.9, 0.7],
        [-3.6, 0, 3.8],
      ],
      [
        [5.6, 0.9, 0.7],
        [-3.8, 0, 8.6],
      ],
      [
        [0.7, 0.9, 3.8],
        [-6.8, 0, 6.2],
      ],
      [
        [2.76, 0.9, 1.1],
        [-3.42, 0, 6.3],
      ],
      [
        [0.95, 1.9, 1.25],
        [-3.9, 0, 1.95],
      ],
      [
        [1.7, 0.74, 0.7],
        [-2.05, 0, 0.35],
      ],
      [
        [0.34, 2.2, 3.3],
        [8.03, 0, 2.2],
      ],
      [
        [2.5, 0.42, 0.46],
        [5.9, 0, 0.23],
      ],
      [
        [2.4, 0.42, 0.9],
        [5.7, 0, 5.15],
      ],
      [
        [2.4, 0.4, 0.22],
        [5.7, 0.42, 4.8],
      ],
      [
        [1.2, 0.4, 0.62],
        [5.72, 0, 6.52],
      ],
      [
        [0.42, 0.56, 2.3],
        [9.38, 0, 7.35],
      ],
    ];
    for (const [size, at] of blocks) small.box('putty', size, at);
    for (const [x, z, r] of [
      [-3.2, 11.3, 0.85],
      [-5.4, 10.7, 0.65],
      [6.3, 11.2, 0.9],
      [8.4, 10.6, 0.6],
    ]) {
      small.cylinder('oakDark', [0.07, 0.05, r * 1.6], [x, 0, z], { segments: 8 });
      small.lathe(
        'leaf',
        Array.from({ length: 11 }, (_, i): [number, number] => {
          const a = -Math.PI / 2 + (i / 10) * Math.PI;
          return [Math.max(0, Math.cos(a) * r), r * 2.1 + Math.sin(a) * r];
        }),
        [x, 0, z],
        { segments: 20 }
      );
    }
  },

  /** Bucket, dustpan and hand brush: the cleaning rota of the first Linux mystery. */
  besen(kit) {
    // zinc bucket, 12 litres
    kit.at([-0.12, 0, -0.01], 20, () => {
      const wall: [number, number][] = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const rib = [0.3, 0.36, 0.78].some((at) => Math.abs(t - at) < 0.022) ? 0.0028 : 0;
        wall.push([0.098 + t * 0.042 + rib, 0.012 + t * 0.228]);
      }
      kit.lathe(
        'zinc',
        [
          [0, 0.01],
          [0.094, 0.01],
          [0.095, 0],
          [0.099, 0],
          [0.1, 0.012],
          ...wall.slice(1),
          [0.1445, 0.2405],
          [0.1455, 0.2435],
          [0.143, 0.2465],
          [0.1395, 0.2445],
          [0.1375, 0.238],
          ...wall
            .slice(1, -1)
            .reverse()
            .map(([r, y]): [number, number] => [r - 0.0022, y]),
          [0.095, 0.014],
          [0, 0.0135],
        ],
        [0, 0, 0],
        { segments: 64 }
      );
      for (const s of [-1, 1]) {
        kit.box('steelLight', [0.006, 0.04, 0.032], [s * 0.1395, 0.196, 0], { bevel: 0.0025 });
        for (const y of [0.203, 0.225])
          kit.cylinder('zinc', [0.0035, 0.0028, 0.0035], [s * 0.1425, y, 0], {
            tilt: [0, 0, s * -90],
            segments: 12,
          });
      }
      const wire: Vec3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI;
        const lift = Math.sin(a);
        wire.push([-Math.cos(a) * 0.1465, 0.214 + lift * 0.075, lift * 0.115]);
      }
      kit.tube('steelLight', wire, 0.0024, { steps: 60 });
      kit.mesh(
        'oak',
        skin(
          rod([-0.042, 0.289, 0.115], [0.042, 0.289, 0.115], 0.0098),
          [-0.056, 0.275, 0.1],
          [0.056, 0.303, 0.13],
          0.0035
        )
      );
    });
    // dustpan with the brush lying in it
    kit.at([0.15, 0, 0.065], -24, () => {
      const pan = (w: number, y: number, z: number): Vec3 => [w, y, z];
      const [front, back] = [0.112, 0.094];
      kit.mesh(
        'petrol',
        loft(
          [
            [
              pan(-front, 0.0004, 0.11),
              pan(front, 0.0004, 0.11),
              pan(front, 0.0024, 0.11),
              pan(-front, 0.0024, 0.11),
            ],
            [
              pan(-back, 0.001, -0.1),
              pan(back, 0.001, -0.1),
              pan(back, 0.003, -0.1),
              pan(-back, 0.003, -0.1),
            ],
          ].map((ring) => [...ring].reverse())
        )
      );
      for (const s of [-1, 1])
        kit.extrude(
          'petrol',
          [
            [-0.11, 0.001],
            [0.1, 0.001],
            [0.1, 0.05],
            [0.02, 0.046],
            [-0.11, 0.006],
          ],
          0.0022,
          [s * 0.1015, 0, 0],
          { turn: 90 + s * 4.9 }
        );
      kit.box('petrol', [0.19, 0.05, 0.0024], [0, 0.001, -0.1], { tilt: [-6, 0, 0] });
      kit.mesh(
        'petrol',
        skin(
          blend(
            0.014,
            rod([0, 0.032, -0.1], [0, 0.041, -0.14], 0.009, 0.0085),
            rod([0, 0.041, -0.14], [0, 0.036, -0.225], 0.0085, 0.0105)
          ),
          [-0.014, 0.014, -0.242],
          [0.014, 0.056, -0.088],
          0.0035
        )
      );
      kit.tipped([0.012, 0.03, 0.0], [-6, 64, 0], () => {
        kit.mesh(
          'oak',
          skin(
            blend(
              0.02,
              block([0, 0.036, 0.055], [0.0205, 0.0105, 0.084], 0.009),
              rod([0, 0.039, -0.035], [0, 0.044, -0.072], 0.0105, 0.0088),
              rod([0, 0.044, -0.072], [0, 0.041, -0.135], 0.0088, 0.0125)
            ),
            [-0.024, 0.018, -0.152],
            [0.024, 0.062, 0.144],
            0.0036
          )
        );
        for (let row = 0; row < 4; row++)
          for (let i = 0; i < 17; i++) {
            const spread = (row - 1.5) * 5;
            kit.cylinder(
              'linen',
              [0.0052, 0.0036, 0.043],
              [(row - 1.5) * 0.0112, -0.014, -0.02 + i * 0.0094 + (row % 2) * 0.004],
              { segments: 6, tilt: [(i - 8) * 1.4, 0, spread] }
            );
          }
      });
    });
  },

  /** Case file with an evidence photo in front of a text terminal. */
  akte(kit) {
    kit.at([-0.09, 0, 0.09], 9, () => {
      kit.box('card', [0.32, 0.0016, 0.235], [0, 0, 0]);
      kit.box('card', [0.06, 0.0016, 0.012], [-0.09, 0, -0.1225], { bevel: 0.0006 });
      for (let i = 0; i < 7; i++)
        kit.box(
          i % 3 ? 'paper' : 'white',
          [0.297, 0.0013, 0.21],
          [((i * 7) % 5) * 0.0011, 0.0016 + i * 0.0014, ((i * 3) % 4) * 0.0009],
          {
            turn: ((i * 5) % 7) * 0.35 - 1,
          }
        );
      const y = 0.0116;
      kit.box('steelLight', [0.05, 0.001, 0.006], [-0.137, y, 0], { turn: 90 });
      for (let i = 0; i < 12; i++)
        kit.box(
          'grey',
          [0.13 - ((i * 5) % 4) * 0.013, 0.0002, 0.0026],
          [-0.052 - ((i * 5) % 4) * 0.0065, y, -0.078 + i * 0.0085]
        );
      kit.box('white', [0.1, 0.0008, 0.074], [0.078, y, 0.026], { turn: 13 });
      kit.box('black', [0.09, 0.0003, 0.058], [0.0772, y + 0.0008, 0.0232], { turn: 13 });
      kit.box('grey', [0.03, 0.0003, 0.026], [0.07, y + 0.0011, 0.03], { turn: 13 });
      // paper clip over the edge of the photo
      const clip: Vec3[] = [
        [0.03, y + 0.002, 0.0],
        [0.052, y + 0.002, 0.004],
        [0.054, y + 0.002, 0.009],
        [0.026, y + 0.002, 0.005],
        [0.024, y + 0.002, -0.003],
        [0.049, y + 0.002, 0.001],
      ];
      kit.tube('steelLight', clip, 0.0006, { steps: 40 });
      kit.cylinder('rust', [0.013, 0.013, 0.0003], [-0.09, y, 0.066], { segments: 28 });
    });
    kit.at([0.09, 0, -0.105], -15, () => tubeMonitor(kit, 0.3, false));
  },

  /** Beige PC of the Windows missions: desktop case, tube monitor on top, keyboard and mouse. */
  altrechner(kit) {
    kit.at([0, 0, -0.075], 0, () => {
      kit.mesh(
        'putty',
        loftBoxes([
          [-0.165, 0.366, 0.098, 0.003, 0.055],
          [0.128, 0.37, 0.1, 0.004, 0.055],
        ])
      );
      kit.mesh(
        'putty',
        loftBoxes([
          [0.1285, 0.376, 0.106, 0.006, 0.055],
          [0.143, 0.376, 0.106, 0.006, 0.055],
          [0.148, 0.366, 0.096, 0.004, 0.055],
        ])
      );
      for (const x of [-0.15, 0.15])
        for (const z of [-0.13, 0.1]) kit.cylinder('rubber', [0.01, 0.01, 0.006], [x, 0, z]);
      const face = 0.148;
      // two 5.25 inch bays, the upper one with a CD drive
      for (const y of [0.0615, 0.018]) {
        kit.box('putty', [0.149, 0.041, 0.003], [0.092, y, face], { bevel: 0.0012 });
        kit.box('black', [0.15, 0.0012, 0.0012], [0.092, y - 0.0012, face]);
      }
      kit.box('black', [0.13, 0.0012, 0.0012], [0.092, 0.0835, face + 0.0025]);
      kit.box('grey', [0.014, 0.005, 0.004], [0.147, 0.068, face + 0.0015], { bevel: 0.001 });
      kit.cylinder('grey', [0.0035, 0.0035, 0.003], [0.035, 0.0705, face + 0.002], {
        tilt: [90, 0, 0],
        segments: 14,
      });
      kit.box('accent', [0.005, 0.0022, 0.0012], [0.128, 0.0705, face + 0.0026]);
      // 3.5 inch floppy drive in the lower bay
      kit.box('black', [0.096, 0.0045, 0.0016], [0.088, 0.0375, face + 0.0022]);
      kit.box('grey', [0.012, 0.007, 0.005], [0.124, 0.027, face + 0.0015], { bevel: 0.001 });
      kit.box('leaf', [0.004, 0.002, 0.001], [0.05, 0.03, face + 0.0028]);
      // air slots, power and reset
      for (let i = 0; i < 11; i++)
        kit.box('black', [0.092, 0.0024, 0.0012], [-0.12, 0.018 + i * 0.0058, face]);
      kit.cylinder('putty', [0.0105, 0.0098, 0.005], [-0.022, 0.077, face - 0.0005], {
        tilt: [90, 0, 0],
        segments: 32,
      });
      kit.cylinder('black', [0.0115, 0.0115, 0.0008], [-0.022, 0.077, face], {
        tilt: [90, 0, 0],
        segments: 32,
      });
      kit.cylinder('grey', [0.0036, 0.0033, 0.003], [-0.022, 0.05, face], {
        tilt: [90, 0, 0],
        segments: 16,
      });
      for (const [x, colour] of [
        [-0.03, 'accent'],
        [-0.015, 'rust'],
      ] as const)
        kit.cylinder(colour, [0.0018, 0.0014, 0.0012], [x, 0.032, face], {
          tilt: [90, 0, 0],
          segments: 10,
        });
      kit.box('steelLight', [0.022, 0.012, 0.0012], [-0.155, 0.091, face], { bevel: 0.0005 });
      kit.at([0, 0.108, -0.015], 0, () => tubeMonitor(kit, 0.35, true));
    });
    keyboard(kit, 'putty', [-0.035, 0, 0.165], 0.4);
    mouse(kit, 'putty', [0.225, 0, 0.17]);
  },

  /** Container ship on a display stand. */
  container(kit) {
    kit.box('oakDark', [0.5, 0.018, 0.13], [0, 0, 0], { bevel: 0.004 });
    for (const x of [-0.13, 0.12]) {
      kit.cylinder('brass', [0.011, 0.011, 0.004], [x, 0.018, 0]);
      kit.cylinder('brass', [0.0045, 0.0045, 0.034], [x, 0.02, 0]);
    }
    // hull: frames from stern to bow, flared above the water line
    const deck = (t: number) => 0.112 + 0.016 * Math.max(0, (t - 0.78) / 0.22) ** 1.6;
    const frame = (t: number, low: number, high: number): Vec3[] => {
      const x = -0.262 + t * 0.524;
      const bow = Math.max(0, (t - 0.66) / 0.34);
      const stern = Math.max(0, (0.13 - t) / 0.13);
      const ring: Vec3[] = [];
      const steps = 9;
      for (let i = 0; i <= steps; i++) {
        const v = i / steps;
        const y = low + (high - low) * v;
        const up = (y - 0.044) / 0.07;
        const fine = bow > 0 ? Math.max(0.012, 1 - bow ** (1.5 + up * 1.3)) : 1 - stern ** 2 * 0.22;
        const belly = Math.min(1, 0.62 + up * 3.2) * (1 - stern * Math.max(0, 0.6 - up) * 0.9);
        ring.push([x + bow * (up - 0.35) * 0.02, y, 0.0405 * fine * belly]);
      }
      return [...ring, ...[...ring].reverse().map(([a, b, c]): Vec3 => [a, b, -c])];
    };
    const rows = Array.from({ length: 41 }, (_, i) => i / 40);
    const line = 0.071;
    kit.mesh(
      'rust',
      loft(
        rows.map((t) => frame(t, 0.046, line)),
        { crease: 40 }
      )
    );
    kit.mesh(
      'slate',
      loft(
        rows.map((t) => frame(t, line, deck(t))),
        { crease: 40 }
      )
    );
    // bulb below the bow, rudder and propeller at the stern
    kit.mesh(
      'rust',
      skin(
        ellipsoid([0.232, 0.054, 0], [0.03, 0.0085, 0.0075]),
        [0.198, 0.042, -0.012],
        [0.266, 0.066, 0.012],
        0.0028
      )
    );
    kit.box('rust', [0.016, 0.03, 0.0028], [-0.262, 0.044, 0], { bevel: 0.001 });
    for (let i = 0; i < 4; i++)
      kit.box('brass', [0.0016, 0.0115, 0.006], [-0.2495, 0.057, 0], {
        tilt: [i * 90, 24, 0],
        bevel: 0.0007,
      });
    // hatch coamings and containers: 20 bays would be too fine, so nine of 40 foot boxes
    const colours = ['petrol', 'greyLight', 'rust', 'slate', 'white', 'petrol', 'card'] as const;
    const [cl, ch, cw] = [0.0405, 0.0088, 0.0081];
    const heights = [5, 6, 6, 5, 6, 5, 4, 3];
    heights.forEach((count, bay) => {
      const x = -0.128 + bay * 0.0445;
      kit.box('steel', [0.0425, 0.004, 0.074 - (bay === 7 ? 0.012 : 0)], [x, 0.111, 0]);
      const across = bay === 7 ? 6 : 8;
      for (let level = 0; level < count; level++)
        for (let k = 0; k < across; k++) {
          if (level === count - 1 && (k * 5 + bay * 3) % 4 === 0) continue;
          const colour = colours[(k * 3 + bay * 5 + level * 2 + ((k * bay) % 3)) % colours.length];
          const at: Vec3 = [x, 0.115 + level * 0.009, (k - (across - 1) / 2) * 0.0086];
          kit.box(colour, [cl, ch, cw], at);
          // ribs only where they can be seen
          if (k === 0 || k === across - 1)
            for (let r = 0; r < 12; r++)
              kit.box(
                colour,
                [0.0014, ch * 0.8, 0.0008],
                [
                  x - cl / 2 + 0.0032 + r * 0.0031,
                  at[1] + ch * 0.1,
                  at[2] + Math.sign(at[2]) * (cw / 2),
                ]
              );
        }
      // lashing bridge between the bays
      if (bay < 7) {
        for (const z of [-0.036, 0.036])
          kit.box('greyLight', [0.0014, 0.034, 0.0016], [x + 0.0222, 0.111, z]);
        kit.box('greyLight', [0.0014, 0.0014, 0.074], [x + 0.0222, 0.144, 0]);
      }
    });
    // deck house with bridge wings, funnel and masts
    kit.box('white', [0.03, 0.076, 0.056], [-0.176, 0.112, 0], { bevel: 0.0012 });
    for (let i = 0; i < 6; i++)
      for (const z of [-1, 1])
        kit.box('black', [0.021, 0.0028, 0.0006], [-0.176, 0.12 + i * 0.0105, z * 0.0281]);
    for (let i = 0; i < 6; i++)
      kit.box('black', [0.0006, 0.0028, 0.044], [-0.1607, 0.12 + i * 0.0105, 0]);
    kit.box('white', [0.022, 0.0125, 0.08], [-0.171, 0.188, 0], { bevel: 0.0012 });
    kit.box('black', [0.0228, 0.0052, 0.0766], [-0.171, 0.1935, 0], { bevel: 0.0005 });
    kit.box('white', [0.012, 0.004, 0.03], [-0.174, 0.2005, 0], { bevel: 0.001 });
    kit.tube(
      'white',
      [
        [-0.174, 0.204, 0],
        [-0.174, 0.232, 0],
      ],
      0.0011
    );
    for (const y of [0.216, 0.224]) kit.box('white', [0.0012, 0.0012, 0.016], [-0.174, y, 0]);
    kit.mesh(
      'petrol',
      loft(
        [0.112, 0.17, 0.176].map((y, i) =>
          roundRect(0.024 - i * 0.002, 0.026 - i * 0.002, 0.008).map(([a, b]): Vec3 => [
            -0.212 + a,
            y,
            -b,
          ])
        )
      )
    );
    for (const z of [-0.005, 0.005])
      kit.cylinder('black', [0.0026, 0.0026, 0.009], [-0.212, 0.174, z], { segments: 12 });
    kit.tube(
      'white',
      [
        [0.236, 0.122, 0],
        [0.236, 0.15, 0],
      ],
      0.0011
    );
    for (const z of [-0.007, 0.007])
      kit.cylinder('steel', [0.004, 0.004, 0.0045], [0.22, 0.121, z], { segments: 14 });
  },

  /** A4 clipboard with a check list on a table easel. */
  checkliste(kit) {
    kit.tipped([0, 0.019, 0.045], [-13, 0, 0], () => {
      kit.mesh(
        'oak',
        loftBoxes([
          [-0.0016, 0.232, 0.322, 0.012, 0.161],
          [0.0012, 0.232, 0.322, 0.012, 0.161],
          [0.0016, 0.231, 0.321, 0.012, 0.161],
        ])
      );
      for (let i = 0; i < 4; i++)
        kit.box(
          i % 2 ? 'paper' : 'white',
          [0.21, 0.297, 0.0004],
          [((i * 3) % 4) * 0.0006 - 0.001, 0.008, 0.0018 + i * 0.0005],
          { tilt: [0, 0, (i - 1.5) * 0.25] }
        );
      const z = 0.0038;
      kit.box('black', [0.11, 0.0075, 0.0003], [-0.038, 0.262, z]);
      for (let i = 0; i < 9; i++) {
        const y = 0.228 - i * 0.0235;
        for (const [w, h, dx, dy] of [
          [0.0125, 0.0009, 0, 0.0058],
          [0.0125, 0.0009, 0, -0.0058],
          [0.0009, 0.0125, 0.0058, -0.0058],
          [0.0009, 0.0125, -0.0058, -0.0058],
        ])
          kit.box('grey', [w, h, 0.0003], [-0.085 + dx, y + dy, z]);
        const [a, b] = [0.128 - ((i * 7) % 4) * 0.017, 0.062 + ((i * 5) % 3) * 0.013];
        kit.box('grey', [a, 0.0028, 0.0003], [-0.068 + a / 2, y + 0.0025, z]);
        kit.box('greyLight', [b, 0.0022, 0.0003], [-0.068 + b / 2, y - 0.0045, z]);
        if (i < 6)
          kit.tube(
            'petrol',
            [
              [-0.0905, y + 0.001, z + 0.0004],
              [-0.0865, y - 0.0035, z + 0.0004],
              [-0.076, y + 0.0095, z + 0.0004],
            ],
            0.0009,
            { steps: 14 }
          );
      }
      // spring clip: base plate, wound spring and lever
      kit.mesh(
        'steelLight',
        loftBoxes([
          [0.0016, 0.1, 0.04, 0.004, 0.297],
          [0.0032, 0.1, 0.04, 0.004, 0.297],
        ])
      );
      // pressed lever: wide jaw below, rounded thumb tab with a hanging hole above
      const curve = (cx: number, cy: number, r: number, from: number, to: number) =>
        Array.from({ length: 7 }, (_, i): [number, number] => {
          const turn = ((from + ((to - from) * i) / 6) * Math.PI) / 180;
          return [cx + Math.cos(turn) * r, cy + Math.sin(turn) * r];
        });
      const half = [
        ...curve(0.042, 0.018, 0.005, 0, 90),
        [0.032, 0.0235],
        [0.0285, 0.027],
        ...curve(0.0185, 0.052, 0.0085, 0, 90),
      ] as [number, number][];
      kit.at([0, 0.2745, 0.0045], 0, () => {
        kit.extrude(
          'steelLight',
          [
            [-0.047, 0],
            [0.047, 0],
            ...half,
            ...half.map(([x, y]): [number, number] => [-x, y]).reverse(),
          ],
          0.0012,
          [0, 0, 0.006],
          { tilt: [9, 0, 0], bevel: 0.0003, holes: [curve(0, 0.0475, 0.0052, 0, -360)] }
        );
        // rolled lip that presses on the paper, two pressed ribs, rolled thumb edge
        for (const [x, y, z, r, l] of [
          [-0.047, 0.0006, 0.0052, 0.0026, 0.094],
          [-0.0185, 0.0604, 0.0156, 0.0021, 0.037],
        ])
          kit.cylinder('steelLight', [r, r, l], [x, y, z], { tilt: [0, 0, -90], segments: 14 });
        for (const x of [-0.031, 0.031])
          kit.box('steelLight', [0.0032, 0.0125, 0.0016], [x, 0.006, 0.0082], {
            tilt: [9, 0, 0],
            bevel: 0.0007,
          });
      });
      kit.cylinder('zinc', [0.0042, 0.0042, 0.1], [-0.05, 0.3, 0.0075], {
        tilt: [0, 0, -90],
        segments: 18,
      });
      for (const x of [-0.034, 0.034])
        kit.cylinder('zinc', [0.0032, 0.0026, 0.0014], [x, 0.283, 0.0055], {
          tilt: [90, 0, 0],
          segments: 14,
        });
    });
    // easel: ledge and two legs
    kit.box('steel', [0.2, 0.004, 0.052], [0, 0.013, 0.05], { bevel: 0.0012 });
    kit.box('steel', [0.2, 0.014, 0.003], [0, 0.013, 0.0765], { bevel: 0.001 });
    for (const x of [-0.075, 0.075]) {
      kit.tube(
        'steel',
        [
          [x, 0.004, 0.075],
          [x, 0.012, 0.04],
          [x, 0.2, -0.004],
        ],
        0.0036,
        { steps: 24 }
      );
      kit.tube(
        'steel',
        [
          [x, 0.2, -0.004],
          [x, 0.004, -0.09],
        ],
        0.0036
      );
    }
    // pencil: hexagonal shaft, bare wood, lead
    kit.tipped([0.17, 0.0042, 0.13], [0, 32, 0], () => {
      const lay = { tilt: [0, 0, 90] as Vec3 };
      kit.cylinder('petrol', [0.0041, 0.0041, 0.135], [0.0675, 0, 0], { ...lay, segments: 6 });
      kit.cylinder('card', [0.0039, 0.0011, 0.017], [-0.0675, 0, 0], { ...lay, segments: 14 });
      kit.cylinder('black', [0.0011, 0.0002, 0.0045], [-0.0845, 0, 0], { ...lay, segments: 8 });
      kit.cylinder('brass', [0.0043, 0.0043, 0.011], [0.0785, 0, 0], { ...lay, segments: 18 });
      kit.cylinder('rust', [0.0038, 0.0038, 0.009], [0.0875, 0, 0], { ...lay, segments: 18 });
    });
  },

  /** Architect's model of a round table: eight seats, seven people, one chair stays empty. */
  figurenmodell(kit) {
    kit.lathe(
      'oakDark',
      [
        [0, 0],
        [0.198, 0],
        [0.2, 0.002],
        [0.2, 0.019],
        [0.198, 0.021],
        [0, 0.021],
      ],
      [0, 0, 0],
      { segments: 80 }
    );
    kit.cylinder('greyLight', [0.186, 0.186, 0.003], [0, 0.021, 0], { segments: 80 });
    const floor = 0.024;
    kit.lathe(
      'oak',
      [
        [0, 0.041],
        [0.07, 0.041],
        [0.0735, 0.0425],
        [0.0735, 0.0455],
        [0.072, 0.047],
        [0, 0.047],
      ],
      [0, floor, 0],
      { segments: 64 }
    );
    kit.lathe(
      'steel',
      [
        [0, 0],
        [0.034, 0],
        [0.034, 0.002],
        [0.008, 0.0045],
        [0.0052, 0.012],
        [0.0052, 0.036],
        [0.018, 0.041],
      ],
      [0, floor, 0],
      { segments: 36 }
    );
    const people = ['white', 'petrol', 'white', 'rust', 'white', 'slate', 'white', null] as const;
    people.forEach((colour, i) => {
      const a = (i / people.length) * 360 + 157;
      kit.at([0, floor, 0], a, () =>
        kit.at([0, 0, -0.112], 0, () => {
          // chair, its back turned to the rim
          kit.mesh(
            'steel',
            loft(
              [0.0215, 0.0235].map((y) =>
                roundRect(0.026, 0.025, 0.005, 4).map(([p, q]): Vec3 => [p, y, -q])
              )
            )
          );
          for (const x of [-0.0105, 0.0105])
            for (const z of [-0.01, 0.01])
              kit.tube(
                'steel',
                [
                  [x, 0.022, z],
                  [x * 1.18, 0, z * 1.18],
                ],
                0.0009,
                { steps: 2 }
              );
          for (const x of [-0.0105, 0.0105])
            kit.tube(
              'steel',
              [
                [x, 0.022, -0.0115],
                [x, 0.05, -0.0155],
              ],
              0.0009,
              { steps: 2 }
            );
          kit.box('steel', [0.025, 0.013, 0.0016], [0, 0.036, -0.0152], {
            tilt: [-8, 0, 0],
            bevel: 0.0007,
          });
          if (!colour) return;
          const lean = ((i * 5) % 3) * 0.0014;
          const arm = (s: number): Sdf =>
            blend(
              0.003,
              rod(
                [s * 0.0118, 0.0515, 0.0 + lean],
                [s * 0.0145, 0.0385, 0.0085 + lean],
                0.0033,
                0.0028
              ),
              rod([s * 0.0145, 0.0385, 0.0085 + lean], [s * 0.0075, 0.0415, 0.0215], 0.0028, 0.0024)
            );
          const leg = (s: number): Sdf =>
            blend(
              0.0025,
              rod([s * 0.0052, 0.0275, -0.002], [s * 0.0062, 0.0265, 0.0165], 0.0052, 0.0042),
              rod([s * 0.0062, 0.0265, 0.0165], [s * 0.0062, 0.0035, 0.0175], 0.0041, 0.0028),
              rod([s * 0.0062, 0.0026, 0.0175], [s * 0.0066, 0.0022, 0.0235], 0.0027, 0.0022)
            );
          kit.mesh(
            colour,
            skin(
              blend(
                0.0035,
                ellipsoid([0, 0.0285, -0.0035], [0.0098, 0.0062, 0.0082]),
                ellipsoid([0, 0.0425, -0.003 + lean], [0.0098, 0.0125, 0.0064]),
                ellipsoid([0, 0.0512, -0.0015 + lean], [0.0128, 0.0046, 0.0052]),
                rod([0, 0.053, -0.001 + lean], [0, 0.0605, 0.0006 + lean], 0.0032),
                ellipsoid([0, 0.0668, 0.0014 + lean], [0.0061, 0.0078, 0.007]),
                arm(-1),
                arm(1),
                leg(-1),
                leg(1)
              ),
              [-0.021, -0.001, -0.015],
              [0.021, 0.077, 0.028],
              0.0023
            )
          );
        })
      );
    });
    // papers and cups on the table
    const top = floor + 0.047;
    for (let i = 0; i < 7; i++) {
      const a = (i / 8) * Math.PI * 2 + (157 * Math.PI) / 180;
      kit.box('paper', [0.0145, 0.0004, 0.0205], [-Math.sin(a) * 0.05, top, -Math.cos(a) * 0.05], {
        turn: (a * 180) / Math.PI + ((i * 7) % 5) * 4 - 8,
      });
      if (i % 2)
        kit.lathe(
          'white',
          [
            [0, 0.0004],
            [0.0018, 0],
            [0.0026, 0.005],
            [0.0021, 0.005],
            [0.0015, 0.001],
            [0, 0.001],
          ],
          [-Math.sin(a + 0.32) * 0.056, top, -Math.cos(a + 0.32) * 0.056],
          { segments: 14 }
        );
    }
  },

  /** Two text books with a game controller on top. */
  lernbuch(kit) {
    book(kit, [0, 0, 0], -8, [0.3, 0.05, 0.232], 'petrol');
    book(kit, [0.004, 0.05, -0.002], 3, [0.272, 0.032, 0.206], 'slate');
    kit.at([0.006, 0.081, 0.006], 14, () => controller(kit));
  },

  /** ATX board (305 x 244 mm) in a stand, with an M.2 drive in its slot and one lying in front. */
  mainboard(kit) {
    for (const x of [-0.095, 0.095]) {
      kit.box('steel', [0.02, 0.024, 0.006], [x, 0, 0.062], { tilt: [-14, 0, 0], bevel: 0.0015 });
      kit.box('steel', [0.02, 0.008, 0.2], [x, 0, -0.02], { bevel: 0.002 });
      kit.box('steel', [0.016, 0.24, 0.005], [x, 0.002, -0.105], {
        tilt: [7, 0, 0],
        bevel: 0.0015,
      });
    }
    // board lies in its own frame: x to the right, z down, parts grow towards +y
    kit.tipped([-0.122, 0.303, -0.034], [76, 0, 0], () => board(kit));
    kit.at([-0.02, 0.0005, 0.135], 12, () => solidStateDrive(kit));
  },

  /** Pigeon holes with sorted letters. */
  postregal(kit) {
    const [w, h, d, t] = [0.5, 0.36, 0.17, 0.012];
    kit.at([0, 0, -0.03], 0, () => {
      kit.box('oak', [w, h, 0.006], [0, 0, -d / 2]);
      for (let i = 0; i <= 4; i++)
        kit.box('oak', [t, h, d], [-w / 2 + t / 2 + ((w - t) * i) / 4, 0, 0], { bevel: 0.001 });
      for (let i = 0; i <= 3; i++)
        kit.box('oak', [w, t, d], [0, ((h - t) * i) / 3, 0], { bevel: 0.001 });
      const cw = (w - t) / 4;
      const ch = (h - t) / 3;
      const fill = [3, 5, 1, 4, 6, 2, 5, 3, 2, 4, 6, 1];
      fill.forEach((count, i) => {
        const x = -w / 2 + t / 2 + cw * ((i % 4) + 0.5);
        const y = ch * Math.floor(i / 4) + t;
        for (let k = 0; k < count; k++) {
          const colour = (['white', 'paper', 'paper', 'card'] as const)[(k + i) % 4];
          kit.box(
            colour,
            [cw - 0.028, 0.0045, 0.15],
            [x + (((k * 7 + i) % 5) - 2) * 0.002, y + k * 0.0052, 0.012 + ((k * 3 + i) % 4) * 0.004]
          );
        }
        kit.box(
          'steelLight',
          [0.05, 0.013, 0.003],
          [x, ch * Math.floor(i / 4) - 0.0005, d / 2 + 0.001]
        );
      });
      kit.box(
        'accent',
        [0.05, 0.013, 0.0035],
        [-w / 2 + t / 2 + cw * 0.5, ch * 2 - 0.0005, d / 2 + 0.0012]
      );
    });
    kit.box('white', [0.13, 0.002, 0.085], [0.11, 0, 0.14], { turn: 18 });
    kit.box('paper', [0.13, 0.002, 0.085], [0.05, 0.002, 0.145], { turn: -11 });
  },

  /** Work place of FiSi GUI: a 24 inch screen with the tool, keyboard, mouse and the thesis. */
  pruefplatz(kit) {
    kit.mesh(
      'steelLight',
      loft(
        [0, 0.0065, 0.008].map((y, i) =>
          roundRect(0.23 - (i === 2 ? 0.003 : 0), 0.17 - (i === 2 ? 0.003 : 0), 0.012).map(
            ([a, b]): Vec3 => [a, y, -b - 0.095]
          )
        )
      )
    );
    kit.mesh(
      'steelLight',
      loft(
        [
          [0.008, -0.135, 0.056, 0.02],
          [0.15, -0.13, 0.05, 0.015],
          [0.25, -0.116, 0.046, 0.012],
        ].map(([y, z, w, d]) => roundRect(w, d, 0.006).map(([a, b]): Vec3 => [a, y, z - b]))
      )
    );
    kit.box('black', [0.1, 0.1, 0.022], [0, 0.2, -0.108], { bevel: 0.004 });
    kit.tipped([0, 0.09, -0.074], [-3, 0, 0], () => {
      kit.mesh(
        'black',
        loftBoxes(
          [
            [-0.03, 0.3, 0.2, 0.02, 0.16],
            [-0.014, 0.5, 0.29, 0.012, 0.162],
            [-0.006, 0.54, 0.324, 0.007, 0.162],
            [0.006, 0.54, 0.324, 0.007, 0.162],
            [0.0075, 0.537, 0.321, 0.006, 0.162],
            [0.0075, 0.528, 0.31, 0.002, 0.164],
            [0.006, 0.5275, 0.3095, 0.002, 0.164],
          ],
          { crease: 24 }
        )
      );
      kit.panel('picture', [0.5264, 0.3084], [0, 0.164, 0.0062]);
      kit.box('accent', [0.007, 0.0012, 0.0006], [0.236, 0.0045, 0.0076]);
    });
    keyboard(kit, 'greyLight', [-0.075, 0, 0.1], 0.33);
    mouse(kit, 'black', [0.128, 0, 0.115]);
    kit.at([0.225, 0, 0.07], -11, () => {
      // bound thesis, open pen on top
      kit.box('white', [0.105, 0.0006, 0.1485], [0, 0, 0]);
      kit.box('paper', [0.104, 0.0085, 0.147], [0, 0.0006, 0]);
      kit.box('white', [0.105, 0.0005, 0.1485], [0.0004, 0.0092, 0.0004], { turn: 0.6 });
      for (let i = 0; i < 18; i++)
        kit.tube(
          'steel',
          Array.from({ length: 9 }, (_, k): Vec3 => {
            const a = (k / 8) * Math.PI * 2;
            return [
              -0.0515 + Math.cos(a) * 0.0055,
              0.0052 + Math.sin(a) * 0.0068,
              -0.068 + i * 0.008,
            ];
          }),
          0.0006,
          { steps: 12 }
        );
      kit.box('black', [0.062, 0.0002, 0.0055], [0.006, 0.0097, -0.046]);
      kit.box('grey', [0.046, 0.0002, 0.0028], [-0.002, 0.0097, -0.036]);
      for (let i = 0; i < 5; i++)
        kit.box(
          'grey',
          [0.058 - (i % 3) * 0.009, 0.0002, 0.0018],
          [0.004 - (i % 3) * 0.0045, 0.0097, 0.02 + i * 0.006]
        );
      kit.tipped([0.022, 0.0142, 0.01], [0, 66, 0], () => {
        const lay = { tilt: [0, 0, 90] as Vec3, segments: 18 };
        kit.cylinder('black', [0.0045, 0.0045, 0.085], [0.045, 0, 0], lay);
        kit.cylinder('steelLight', [0.0046, 0.0046, 0.01], [-0.04, 0, 0], lay);
        kit.cylinder('black', [0.0044, 0.0014, 0.014], [-0.05, 0, 0], lay);
        kit.cylinder('steelLight', [0.0022, 0.0022, 0.009], [0.054, 0, 0], lay);
        kit.box('steelLight', [0.034, 0.0012, 0.0032], [0.026, 0.0046, 0], { bevel: 0.0005 });
      });
    });
  },

  /** Printing desk calculator with a strip of paper. */
  tischrechner(kit) {
    const [w, l] = [0.225, 0.29];
    // side view, front to the right; seen from +x after turning
    const side: [number, number][] = [
      [-l / 2, 0.004],
      [l / 2 - 0.006, 0.004],
      [l / 2, 0.01],
      [l / 2, 0.026],
      [l / 2 - 0.006, 0.031],
      [0.0, 0.052],
      [-0.032, 0.085],
      [-0.044, 0.09],
      [-l / 2 + 0.012, 0.09],
      [-l / 2, 0.078],
    ];
    kit.extrude('putty', side, w, [0, 0, 0], { turn: -90, bevel: 0.0035 });
    for (const x of [-0.09, 0.09])
      for (const z of [-0.12, 0.12]) kit.cylinder('rubber', [0.008, 0.008, 0.005], [x, 0, z]);
    // display behind a dark window, tilted towards the user
    kit.tipped([0, 0.0685, 0.0165], [-44, 0, 0], () => {
      kit.box('black', [0.168, 0.034, 0.002], [0, -0.017, 0], { bevel: 0.0009 });
      digits(kit, '  184.50', [0.071, -0.0085, 0.0021], 0.0105);
    });
    // key field on the slope
    kit.tipped([0, 0.0432, 0.072], [8.4, 0, 0], () => {
      kit.box('black', [0.206, 0.0012, 0.128], [0, -0.0008, 0], { bevel: 0.0005 });
      const pitch = 0.0252;
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 8; c++) {
          const x = (c - 3.5) * pitch;
          const z = (r - 2) * pitch;
          if (c === 7 && r === 4) continue;
          const double = c === 7 && r === 3;
          const number = c >= 3 && c <= 5 && r >= 1;
          const colour = double
            ? 'petrol'
            : number
              ? 'white'
              : c === 0 && r === 4
                ? 'rust'
                : 'grey';
          kit.mesh(
            colour,
            loft(
              (
                [
                  [0, 1, 0.0025],
                  [0.004, 1, 0.0025],
                  [0.0092, 0.8, 0.003],
                  [0.01, 0.74, 0.003],
                ] as const
              ).map(([y, k, radius]) =>
                roundRect(
                  0.0212 * k,
                  (0.0212 + (double ? pitch : 0)) * k + (double ? 0.0212 * (1 - k) * 0.5 : 0),
                  radius,
                  3
                ).map(([a, b]): Vec3 => [x + a, y, z + (double ? pitch / 2 : 0) - b])
              ),
              { start: false }
            )
          );
        }
    });
    // paper roll in its holder and the printed strip
    for (const x of [-0.041, 0.041])
      kit.extrude(
        'putty',
        [
          [-0.018, 0],
          [0.018, 0],
          [0.008, 0.04],
          [-0.008, 0.04],
        ],
        0.004,
        [x, 0.088, -0.112],
        { turn: -90, bevel: 0.0008 }
      );
    kit.cylinder('paper', [0.029, 0.029, 0.057], [-0.0285, 0.122, -0.112], {
      tilt: [0, 0, -90],
      segments: 48,
    });
    kit.cylinder('card', [0.0062, 0.0062, 0.082], [-0.041, 0.122, -0.112], {
      tilt: [0, 0, -90],
      segments: 20,
    });
    kit.box('black', [0.072, 0.003, 0.012], [0, 0.0895, -0.058], { bevel: 0.001 });
    const curve = Array.from({ length: 25 }, (_, i): [number, number] => {
      const t = i / 24;
      return [
        -0.058 + Math.sin(t * 2.3) * 0.016 - t ** 3 * 0.034,
        0.09 + Math.sin(t * 1.9) * 0.118,
      ];
    });
    const outline = [
      ...curve,
      ...[...curve].reverse().map(([a, b]): [number, number] => [a - 0.0004, b + 0.0003]),
    ];
    kit.extrude('white', outline, 0.0565, [0, 0, 0], { turn: -90 });
    for (let i = 0; i < 9; i++) {
      const at = 3 + i * 2;
      const [[a, b], [c, d]] = [curve[at], curve[at + 1]];
      const lean = (Math.atan2(a - c, d - b) * 180) / Math.PI;
      const wide = 0.018 + ((i * 5) % 4) * 0.005;
      kit.box('grey', [wide, 0.0028, 0.0003], [0.021 - wide / 2, b, a + 0.0004], {
        tilt: [-lean, 0, 0],
      });
    }
  },

  /** Bundle of newspapers with an open one on top. */
  zeitungen(kit) {
    for (let i = 0; i < 9; i++) {
      const turn = ((i * 37) % 7) - 3;
      kit.box(
        i % 3 === 1 ? 'white' : 'paper',
        [0.35, 0.013, 0.26],
        [((i * 13) % 5) * 0.0015 - 0.003, i * 0.0132, 0],
        { turn, bevel: 0.005 }
      );
    }
    const top = 9 * 0.0132;
    kit.box('linen', [0.007, top + 0.006, 0.272], [-0.05, 0, 0], { bevel: 0.002 });
    kit.box('linen', [0.36, top + 0.0065, 0.007], [0, 0, 0.02], { bevel: 0.002 });
    kit.at([0.012, top + 0.006, 0.006], 7, () => {
      kit.box('white', [0.33, 0.004, 0.25], [0, 0, 0], { bevel: 0.001 });
      kit.box('black', [0.27, 0.0008, 0.026], [0, 0.004, -0.092]);
      kit.panel('picture', [0.15, 0.094], [-0.06, 0.0046, -0.018], { tilt: [-90, 0, 0] });
      for (let c = 0; c < 2; c++)
        for (let i = 0; i < 9; i++)
          kit.box(
            'grey',
            [0.055 - ((i * c) % 3) * 0.006, 0.0006, 0.0035],
            [0.055 + c * 0.068, 0.004, -0.06 + i * 0.0095]
          );
      for (let c = 0; c < 4; c++)
        for (let i = 0; i < 7; i++)
          kit.box('grey', [0.055, 0.0006, 0.0035], [-0.108 + c * 0.07, 0.004, 0.042 + i * 0.0095]);
    });
  },
};

/** Walls of a room in the model, with a gap at every door. */
function modelWalls(kit: Kit, { id, bounds: { x, z } }: Room, h: number, t: number) {
  const gaps = (side: 'W' | 'E' | 'S' | 'N') =>
    DOORS.filter((door) =>
      id === 'flur'
        ? door.side === side
        : door.room === id && { W: 'E', E: 'W', S: 'N' }[door.side] === side
    ).map(({ span }) => span);
  const pieces = ([from, to]: [number, number], spans: [number, number][]) => {
    const edges = [from, ...spans.flat().sort((a, b) => a - b), to];
    return edges.flatMap((a, i): [number, number][] => (i % 2 ? [] : [[a, edges[i + 1]]]));
  };
  for (const [side, at] of [
    ['W', x[0] - t / 2],
    ['E', x[1] + t / 2],
  ] as const)
    for (const [a, b] of pieces([z[0] - t, z[1] + t], gaps(side)))
      kit.box('white', [t, h, b - a], [at, 0, (a + b) / 2]);
  for (const [side, at] of [
    ['N', z[0] - t / 2],
    ['S', z[1] + t / 2],
  ] as const)
    for (const [a, b] of pieces(x, gaps(side)))
      kit.box('white', [b - a, h, t], [(a + b) / 2, 0, at]);
}

/** Tube monitor on a swivel foot; `size` is the width of its front. The picture bulges slightly. */
function tubeMonitor(kit: Kit, size: number, wide: boolean) {
  const [w, h] = [size, size * 0.86];
  const foot = 0.03;
  const y = foot + h / 2;
  kit.lathe(
    'putty',
    [
      [0, 0],
      [w * 0.31, 0],
      [w * 0.31, 0.007],
      [w * 0.29, 0.011],
      [w * 0.17, 0.016],
      [w * 0.15, foot + 0.004],
      [0, foot + 0.004],
    ],
    [0, 0, 0],
    { segments: 56 }
  );
  const [iw, ih] = [w * 0.8, w * 0.6];
  const lift = y + h * 0.035;
  kit.mesh(
    'putty',
    loftBoxes(
      [
        [-w * 0.62, w * 0.42, h * 0.46, 0.012, y - h * 0.06],
        [-w * 0.6, w * 0.46, h * 0.5, 0.016, y - h * 0.06],
        [-w * 0.34, w * 0.6, h * 0.66, 0.02, y - h * 0.03],
        [-w * 0.1, w * 0.9, h * 0.92, 0.016, y],
        [-w * 0.08, w * 0.985, h * 0.985, 0.012, y],
        [w * 0.1, w, h, 0.012, y],
        [w * 0.125, w * 0.988, h * 0.986, 0.011, y],
        [w * 0.13, w * 0.965, h * 0.96, 0.01, y],
        [w * 0.13, iw * 1.07, ih * 1.08, 0.014, lift],
        [w * 0.105, iw, ih, 0.012, lift],
      ],
      { end: false, crease: 24 }
    )
  );
  // black mask between case and glass
  kit.mesh(
    'black',
    loftBoxes(
      [
        [w * 0.108, iw * 1.004, ih * 1.004, 0.012, lift],
        [w * 0.082, iw * 0.95, ih * 0.94, 0.01, lift],
      ],
      { start: false, end: false }
    )
  );
  kit.box('black', [iw, ih, 0.002], [0, lift - ih / 2, w * 0.06]);
  kit.screenTube('picture', [iw * 0.965, ih * 0.955], w * 0.026, [0, lift, w * 0.105]);
  const face = w * 0.13;
  const low = foot + h * 0.055;
  kit.cylinder('accent', [0.0018, 0.0014, 0.001], [w * 0.33, low, face], {
    tilt: [90, 0, 0],
    segments: 12,
  });
  kit.cylinder('grey', [0.0052, 0.0046, 0.0035], [w * 0.41, low, face - 0.001], {
    tilt: [90, 0, 0],
    segments: 24,
  });
  kit.box('steelLight', [0.026, 0.006, 0.0008], [-w * 0.38, low - 0.003, face], { bevel: 0.0003 });
  if (wide)
    for (let i = 0; i < 4; i++)
      kit.cylinder('putty', [0.0044, 0.0038, 0.003], [w * (0.02 + i * 0.055), low, face - 0.001], {
        tilt: [90, 0, 0],
        segments: 20,
      });
  // cooling slots on the top
  for (let i = 0; i < 14; i++)
    kit.box(
      'black',
      [w * 0.026, 0.0008, w * 0.13],
      [w * (-0.24 + i * 0.037), y + h * 0.393 - 0.0003, -w * 0.21],
      { tilt: [-30, 0, 0] }
    );
}

/** Hard-cover book lying on its back cover, spine to the left. */
function book(kit: Kit, at: Vec3, turn: number, [w, h, d]: Vec3, colour: 'petrol' | 'slate') {
  kit.at(at, turn, () => {
    const t = 0.003;
    for (const y of [0, h - t]) kit.box(colour, [w, t, d], [0, y, 0], { bevel: 0.0011 });
    // rounded spine with a joint on both covers
    const spine: [number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI / 2 + (i / 14) * Math.PI;
      spine.push([-w / 2 + 0.004 + Math.cos(a) * 0.011, h / 2 + Math.sin(a) * (h / 2)]);
    }
    const inner = [...spine]
      .reverse()
      .map(([x, y]): [number, number] => [x + 0.0028, h / 2 + (y - h / 2) * 0.93]);
    kit.extrude(colour, [...spine, ...inner], d, [0, 0, 0]);
    // pages: many thin layers give the edge its lines
    const layers = Math.round((h - 2 * t) / 0.0021);
    for (let i = 0; i < layers; i++) {
      const inset = 0.004 + ((i * 7) % 3) * 0.00035;
      kit.box(
        i % 4 ? 'paper' : 'white',
        [w - inset - 0.004, 0.002, d - inset * 2],
        [0.0, t + (i * (h - 2 * t)) / layers, 0]
      );
    }
    for (const s of [-1, 1])
      kit.box('white', [0.007, h * 0.8, 0.0016], [-w / 2 + 0.002, h * 0.1, s * (d / 2 - 0.0035)], {
        bevel: 0.0006,
      });
    // stamped cover
    const top = h;
    kit.box('white', [w * 0.5, 0.0002, 0.013], [-w * 0.12, top, -d * 0.3]);
    kit.box('white', [w * 0.34, 0.0002, 0.013], [-w * 0.2, top, -d * 0.2]);
    kit.box('greyLight', [w * 0.24, 0.0002, 0.005], [-w * 0.25, top, d * 0.37]);
    for (const y of [0.24, 0.76])
      kit.box('white', [0.0006, 0.0014, d * 0.6], [-w / 2 - 0.0062, h * y, 0]);
  });
}

/** Game controller, 160 x 106 mm, the player sits at +z. */
function controller(kit: Kit) {
  const mirror = (part: (s: number) => Sdf): Sdf[] => [part(-1), part(1)];
  const stick = 0.0275;
  const body = blend(
    0.016,
    block([0, 0.03, -0.012], [0.056, 0.0145, 0.03], 0.012),
    ...mirror((s) => ellipsoid([s * 0.052, 0.0305, -0.014], [0.0325, 0.0175, 0.0345])),
    ...mirror((s) => rod([s * 0.06, 0.0285, 0.004], [s * 0.0705, 0.0165, 0.068], 0.0195, 0.0135))
  );
  const shell = cut(
    cut(body, ellipsoid([-stick, 0.0505, 0.0145], [0.0145, 0.0105, 0.0145])),
    ellipsoid([stick, 0.0505, 0.0145], [0.0145, 0.0105, 0.0145])
  );
  kit.mesh('white', skin(shell, [-0.092, -0.002, -0.054], [0.092, 0.054, 0.086], 0.0026));
  // darker middle part, slightly proud of the shell
  kit.mesh(
    'black',
    skin(
      (x, y, z) =>
        Math.max(
          body(x, y, z) - 0.0004,
          block([0, 0.03, 0.022], [0.044, 0.04, 0.016], 0.008)(x, y, z),
          -ellipsoid([-stick, 0.0505, 0.0145], [0.014, 0.0105, 0.014])(x, y, z),
          -ellipsoid([stick, 0.0505, 0.0145], [0.014, 0.0105, 0.014])(x, y, z)
        ),
      [-0.05, 0.005, 0.002],
      [0.05, 0.054, 0.044],
      0.0022
    )
  );
  for (const s of [-1, 1]) {
    const x = s * stick;
    const z = 0.0145;
    kit.lathe(
      'black',
      [
        [0.0125, 0.0375],
        [0.0085, 0.0425],
        [0.0052, 0.0445],
        [0.005, 0.0495],
      ],
      [x, 0, z],
      { segments: 32 }
    );
    kit.lathe(
      'rubber',
      [
        [0.005, 0.049],
        [0.0082, 0.05],
        [0.0092, 0.0514],
        [0.0092, 0.0534],
        [0.0084, 0.0545],
        [0.0074, 0.0545],
        [0.0066, 0.0535],
        [0, 0.0527],
      ],
      [x, 0, z],
      { segments: 40 }
    );
    // shoulder button and trigger
    kit.mesh(
      'grey',
      skin(
        block([s * 0.052, 0.0375, -0.0455], [0.0185, 0.0042, 0.0065], 0.0036),
        [s * 0.052 - 0.021, 0.031, -0.055],
        [s * 0.052 + 0.021, 0.044, -0.036],
        0.0022
      )
    );
    kit.mesh(
      'black',
      skin(
        blend(
          0.006,
          block([s * 0.052, 0.0265, -0.0475], [0.0165, 0.0058, 0.008], 0.005),
          rod([s * 0.052 - 0.011, 0.02, -0.055], [s * 0.052 + 0.011, 0.02, -0.055], 0.0042)
        ),
        [s * 0.052 - 0.021, 0.012, -0.064],
        [s * 0.052 + 0.021, 0.036, -0.036],
        0.0024
      )
    );
  }
  // touch pad with its seam
  kit.mesh(
    'white',
    loft(
      [0.0438, 0.0456, 0.046].map((y, i) =>
        roundRect(0.05 - (i === 2 ? 0.001 : 0), 0.0255 - (i === 2 ? 0.001 : 0), 0.004).map(
          ([a, b]): Vec3 => [a, y, -0.024 - b]
        )
      )
    )
  );
  // direction pad
  const pad: Vec3 = [-0.0535, 0, -0.0155];
  for (const [dx, dz, turn] of [
    [0, -0.0082, 0],
    [0.0082, 0, -90],
    [0, 0.0082, 180],
    [-0.0082, 0, 90],
  ] as const)
    kit.at([pad[0] + dx, 0.0468, pad[2] + dz], turn, () =>
      kit.mesh(
        'greyLight',
        loft(
          [0, 0.0016, 0.0022].map((y, i) => {
            const k = i === 2 ? 0.86 : 1;
            return (
              [
                [-0.0034, -0.0045],
                [-0.0034, 0.0022],
                [0, 0.0055],
                [0.0034, 0.0022],
                [0.0034, -0.0045],
              ] as const
            ).map(([a, b]): Vec3 => [a * k, y, b * k]);
          })
        )
      )
    );
  // action buttons, one of them lit
  const buttons = [
    [0, -0.0098, 'greyLight'],
    [0.0098, 0, 'greyLight'],
    [0, 0.0098, 'accent'],
    [-0.0098, 0, 'greyLight'],
  ] as const;
  for (const [dx, dz, colour] of buttons)
    kit.lathe(
      colour,
      [
        [0.0046, 0.0455],
        [0.0046, 0.049],
        [0.0042, 0.0496],
        [0, 0.0499],
      ],
      [0.0535 + dx, 0, -0.0155 + dz],
      { segments: 28 }
    );
  for (const s of [-1, 1])
    kit.mesh(
      'greyLight',
      loft(
        [0.0445, 0.0474].map((y) =>
          roundRect(0.0034, 0.0075, 0.0017, 4).map(([a, b]): Vec3 => [
            s * 0.0315 + a,
            y,
            -0.031 - b,
          ])
        )
      )
    );
  kit.cylinder('grey', [0.0034, 0.0034, 0.0012], [0, 0.0438, 0.0215], { segments: 20 });
}

/** Everything on the ATX board; origin is its upper left corner, x right, z down. */
function board(kit: Kit) {
  const [w, l] = [0.244, 0.305];
  kit.box('pcb', [w, 0.0016, l], [w / 2, 0, l / 2]);
  const y = 0.0016;
  const put = (name: SurfaceName, [a, h, b]: Vec3, x: number, z: number, lift = 0, bevel = 0) =>
    kit.box(name, [a, h, b], [x, y + lift, z], { bevel });
  // mounting holes at their standard places
  for (const x of [0.0165, 0.1705, 0.2275])
    for (const z of [0.0102, 0.165, 0.2946]) {
      kit.cylinder('gold', [0.0042, 0.0042, 0.0002], [x, y, z], { segments: 24 });
      kit.cylinder('black', [0.002, 0.002, 0.0003], [x, y, z], { segments: 16 });
    }
  // connectors on the back edge
  const ports: [number, number, number][] = [
    [0.03, 0.017, 0.028],
    [0.062, 0.017, 0.015],
    [0.082, 0.017, 0.016],
    [0.103, 0.026, 0.02],
    [0.127, 0.03, 0.02],
  ];
  for (const [z, d, h] of ports) {
    put('steelLight', [0.021, h, d], 0.0085, z, 0, 0.0006);
    put('black', [0.0008, h * 0.55, d * 0.72], -0.0022, z, h * 0.22);
  }
  for (const z of [0.148, 0.16])
    for (const lift of [0.001, 0.0125]) {
      put('black', [0.017, 0.0112, 0.0112], 0.0075, z, lift, 0.0006);
      kit.cylinder('greyLight', [0.004, 0.004, 0.002], [-0.0005, y + lift + 0.0056, z], {
        tilt: [0, 0, 90],
        segments: 18,
      });
    }
  // heat sinks of the voltage regulators
  const fins = (x: number, z: number, a: number, b: number, h: number, along: 'x' | 'z') => {
    put('steel', [a, h * 0.45, b], x, z, 0.002, 0.001);
    const count = Math.round((along === 'x' ? a : b) / 0.0042);
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) / count - 0.5;
      if (along === 'x') put('steel', [0.0018, h * 0.6, b], x + s * a, z, h * 0.4, 0.0004);
      else put('steel', [a, h * 0.6, 0.0018], x, z + s * b, h * 0.4, 0.0004);
    }
  };
  fins(0.0405, 0.082, 0.021, 0.094, 0.028, 'z');
  fins(0.0985, 0.0195, 0.084, 0.02, 0.024, 'x');
  // chokes and capacitors around the socket
  for (let i = 0; i < 8; i++)
    put('grey', [0.0072, 0.006, 0.0072], 0.0572, 0.042 + i * 0.0105, 0, 0.0008);
  for (let i = 0; i < 7; i++)
    put('grey', [0.0072, 0.006, 0.0072], 0.067 + i * 0.0105, 0.035, 0, 0.0008);
  const can = (x: number, z: number, r = 0.0032, h = 0.0085) => {
    kit.lathe(
      'zinc',
      [
        [r, 0],
        [r, h - 0.0006],
        [r - 0.0005, h],
        [0, h],
      ],
      [x, y, z],
      { segments: 18 }
    );
    kit.box('black', [r * 0.9, 0.0002, r * 1.4], [x - r * 0.45, y + h, z]);
  };
  for (let i = 0; i < 6; i++) can(0.0665, 0.05 + i * 0.0102);
  for (let i = 0; i < 5; i++) can(0.081 + i * 0.0105, 0.0445);
  for (let i = 0; i < 6; i++)
    can(0.024 + (i % 2) * 0.0085, 0.245 + Math.floor(i / 2) * 0.0085, 0.0028, 0.0072);
  // socket: frame, lever and the processor itself
  const [cx, cz] = [0.104, 0.0855];
  put('black', [0.054, 0.004, 0.06], cx, cz, 0, 0.001);
  for (const s of [-1, 1]) {
    put('steelLight', [0.0045, 0.0022, 0.054], cx + s * 0.0225, cz, 0.004, 0.0006);
    put('steelLight', [0.0495, 0.0022, 0.005], cx, cz + s * 0.0245, 0.004, 0.0006);
    for (const t of [-1, 1])
      kit.cylinder(
        'steel',
        [0.0026, 0.0024, 0.0026],
        [cx + s * 0.0225, y + 0.006, cz + t * 0.0245],
        { segments: 6 }
      );
  }
  kit.tube(
    'steelLight',
    [
      [cx + 0.029, y + 0.004, cz - 0.03],
      [cx + 0.0295, y + 0.0045, cz],
      [cx + 0.0295, y + 0.0045, cz + 0.03],
      [cx + 0.0335, y + 0.0048, cz + 0.0325],
    ],
    0.0009,
    { steps: 24 }
  );
  put('leaf', [0.0385, 0.0012, 0.0425], cx, cz, 0.004);
  kit.mesh(
    'zinc',
    loft(
      [
        [0.0052, 0.036, 0.038],
        [0.0064, 0.036, 0.038],
        [0.0064, 0.0325, 0.0345],
        [0.0084, 0.0318, 0.0338],
      ].map(([h, a, b]) =>
        roundRect(a, b, 0.0022, 3).map(([p, q]): Vec3 => [cx + p, y + h, cz - q])
      )
    )
  );
  for (let i = 0; i < 3; i++)
    put(
      'grey',
      [0.017 - i * 0.004, 0.0001, 0.0016],
      cx - 0.003 - i * 0.002,
      cz - 0.004 + i * 0.0042,
      0.0084
    );
  // four memory slots, two of them filled
  for (let i = 0; i < 4; i++) {
    const x = 0.165 + i * 0.0096;
    put(i % 2 ? 'black' : 'grey', [0.0068, 0.0075, 0.133], x, 0.081, 0, 0.0004);
    put('white', [0.0068, 0.0125, 0.0055], x, 0.0118, 0, 0.0008);
    put('white', [0.0068, 0.0125, 0.0055], x, 0.1502, 0, 0.0008);
    if (i % 2 === 0) continue;
    put('pcb', [0.0013, 0.0265, 0.1285], x, 0.081, 0.0055);
    for (const s of [-1, 1]) {
      put('steel', [0.0016, 0.0225, 0.128], x + s * 0.0021, 0.081, 0.0105, 0.0004);
      for (let k = 0; k < 6; k++)
        put('steelLight', [0.0004, 0.0155, 0.0014], x + s * 0.0031, 0.03 + k * 0.02, 0.0135);
    }
    put('steelLight', [0.0062, 0.0014, 0.1], x, 0.081, 0.0328, 0.0004);
  }
  // power: 24 pins at the right edge, 8 pins at the top
  const power = (x: number, z: number, columns: number, rows: number) => {
    const p = 0.0042;
    put('black', [columns * p + 0.0014, 0.0125, rows * p + 0.0014], x, z, 0, 0.0005);
    for (let a = 0; a < columns; a++)
      for (let b = 0; b < rows; b++) {
        put(
          'rubber',
          [0.0032, 0.0003, 0.0032],
          x + (a - (columns - 1) / 2) * p,
          z + (b - (rows - 1) / 2) * p,
          0.0124
        );
        put(
          'gold',
          [0.0009, 0.0004, 0.0009],
          x + (a - (columns - 1) / 2) * p,
          z + (b - (rows - 1) / 2) * p,
          0.0126
        );
      }
  };
  power(0.2355, 0.083, 2, 12);
  power(0.0405, 0.0135, 4, 2);
  // expansion slots: x16 with steel armour, x1, x16
  const slot = (z: number, length: number, armoured: boolean) => {
    const x = 0.0465 + length / 2;
    put(armoured ? 'steelLight' : 'black', [length, 0.0108, 0.0076], x, z, 0, 0.0005);
    put('black', [length - 0.003, 0.0003, 0.0022], x, z, 0.0107);
    put('rubber', [0.0018, 0.0112, 0.0078], 0.0465 + 0.0125, z);
    if (length > 0.05) put('black', [0.0065, 0.0135, 0.0045], 0.0465 + length + 0.003, z, 0, 0.001);
  };
  slot(0.1755, 0.089, true);
  slot(0.2163, 0.025, false);
  slot(0.257, 0.089, false);
  // the slot this talk is about, with a drive screwed down
  kit.at([0.0545, y, 0.1545], 0, () => {
    kit.box('black', [0.0085, 0.0042, 0.0225], [0, 0, 0], { bevel: 0.0004 });
    kit.at([0.043, 0.0022, 0], 0, () => solidStateDrive(kit));
    kit.cylinder('brass', [0.0028, 0.0028, 0.0022], [0.0835, 0, 0], { segments: 6 });
    kit.cylinder('steelLight', [0.0029, 0.0026, 0.0014], [0.0835, 0.003, 0], { segments: 20 });
  });
  kit.box('black', [0.0085, 0.0042, 0.0225], [0.0545, y, 0.2365], { bevel: 0.0004 });
  for (const x of [0.098, 0.118, 0.138])
    kit.cylinder('gold', [0.0024, 0.0024, 0.0003], [x, y, 0.2365], { segments: 18 });
  // chipset cooler with slanted grooves
  put('steel', [0.056, 0.0085, 0.056], 0.193, 0.2205, 0, 0.0014);
  for (let i = 0; i < 7; i++)
    kit.box(
      'steelLight',
      [0.05 - Math.abs(i - 3) * 0.008, 0.0004, 0.0012],
      [0.193, y + 0.0083, 0.2025 + i * 0.006],
      { turn: 24 }
    );
  // sata ports on the edge, usb header, battery, audio and controller chips
  for (let i = 0; i < 3; i++)
    for (const lift of [0, 0.0072]) {
      put('black', [0.016, 0.0066, 0.0145], 0.2365, 0.193 + i * 0.0165, lift, 0.0005);
      put('rubber', [0.0004, 0.0028, 0.0108], 0.2446, 0.193 + i * 0.0165, lift + 0.0018);
    }
  put('petrol', [0.0118, 0.0095, 0.0205], 0.236, 0.126, 0, 0.0006);
  kit.lathe(
    'black',
    [
      [0.0115, 0],
      [0.0115, 0.0035],
      [0.0105, 0.0035],
      [0.0103, 0.001],
    ],
    [0.153, y, 0.2435],
    { segments: 40 }
  );
  kit.lathe(
    'steelLight',
    [
      [0.01, 0.001],
      [0.01, 0.0036],
      [0.0094, 0.0042],
      [0, 0.0042],
    ],
    [0.153, y, 0.2435],
    { segments: 40 }
  );
  for (const [x, z, a, b] of [
    [0.0305, 0.225, 0.0085, 0.0085],
    [0.0285, 0.183, 0.007, 0.007],
    [0.152, 0.273, 0.0125, 0.0125],
    [0.112, 0.281, 0.006, 0.005],
    [0.0325, 0.142, 0.009, 0.009],
    [0.152, 0.1545, 0.007, 0.007],
  ])
    chip(kit, [x, y, z], a, b);
  // pin headers along the lower edge
  for (const [x, n] of [
    [0.03, 5],
    [0.062, 5],
    [0.092, 5],
    [0.122, 5],
    [0.186, 9],
    [0.216, 5],
  ] as const) {
    put('black', [n * 0.00254, 0.0024, 0.0051], x, 0.2965);
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1])
        put(
          'gold',
          [0.0006, 0.0062, 0.0006],
          x + (i - (n - 1) / 2) * 0.00254,
          0.2965 + s * 0.00127,
          0.0022
        );
  }
  // resistors and small capacitors, kept clear of the big parts
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const free: [number, number, number, number][] = [
    [0.02, 0.19, 0.045, 0.29],
    [0.075, 0.209, 0.16, 0.232],
    [0.142, 0.165, 0.162, 0.232],
    [0.05, 0.119, 0.15, 0.139],
    [0.07, 0.268, 0.22, 0.29],
    [0.205, 0.015, 0.228, 0.16],
  ];
  for (const [x0, z0, x1, z1] of free)
    for (let i = 0; i < 34; i++) {
      const [x, z] = [x0 + random() * (x1 - x0), z0 + random() * (z1 - z0)];
      const across = random() < 0.5;
      const size: Vec3 = across ? [0.0018, 0.0008, 0.0009] : [0.0009, 0.0008, 0.0018];
      kit.cap(random() < 0.45 ? 'black' : 'card', size, [x, y, z], { taper: 0.96 });
      for (const s of [-1, 1])
        kit.cap(
          'steelLight',
          across ? [0.0005, 0.00085, 0.001] : [0.001, 0.00085, 0.0005],
          [x + (across ? s * 0.0009 : 0), y, z + (across ? 0 : s * 0.0009)],
          { taper: 0.96 }
        );
    }
}

/** Flat chip with legs on all four sides. */
function chip(kit: Kit, [x, y, z]: Vec3, a: number, b: number) {
  kit.box('black', [a, 0.0013, b], [x, y + 0.0002, z], { bevel: 0.0002 });
  kit.cylinder('grey', [0.0005, 0.0005, 0.0001], [x - a * 0.36, y + 0.0015, z - b * 0.36], {
    segments: 10,
  });
  const legs = Math.round(a / 0.0011);
  for (let i = 0; i < legs; i++) {
    const s = ((i + 0.5) / legs - 0.5) * 0.9;
    for (const t of [-1, 1]) {
      kit.cap('steelLight', [0.0005, 0.0006, 0.0011], [x + s * a, y, z + t * (b / 2 + 0.0003)], {
        taper: 0.9,
      });
      kit.cap('steelLight', [0.0011, 0.0006, 0.0005], [x + t * (a / 2 + 0.0003), y, z + s * b], {
        taper: 0.9,
      });
    }
  }
}

/** M.2 drive of the usual size, 80 x 22 mm; contacts at the left with the notch of the M key. */
function solidStateDrive(kit: Kit) {
  const outline: [number, number][] = [
    [-0.04, -0.0098],
    [-0.0385, -0.011],
    [0.04, -0.011],
    [0.04, -0.0018],
    [0.0386, -0.0014],
    [0.0382, 0],
    [0.0386, 0.0014],
    [0.04, 0.0018],
    [0.04, 0.011],
    [-0.0385, 0.011],
    [-0.04, 0.0098],
    [-0.04, 0.0068],
    [-0.0362, 0.0068],
    [-0.0362, 0.0056],
    [-0.04, 0.0056],
  ];
  kit.extrude('black', outline, 0.0008, [0, 0.0004, 0], { tilt: [-90, 0, 0] });
  for (let i = 0; i < 38; i++) {
    const z = 0.0094 - i * 0.0005;
    if (z < -0.0052 && z > -0.0074) continue;
    kit.box('gold', [0.0026, 0.00012, 0.00034], [-0.0384, 0.0008, z]);
  }
  chip(kit, [-0.0235, 0.0008, 0], 0.0115, 0.0115);
  kit.box('black', [0.0135, 0.0012, 0.0185], [-0.0025, 0.0008, 0], { bevel: 0.0003 });
  for (const x of [0.0145, 0.03])
    kit.box('black', [0.0135, 0.0012, 0.0185], [x, 0.0008, 0], { bevel: 0.0003 });
  kit.box('white', [0.0445, 0.0002, 0.0145], [0.0145, 0.0021, 0.001]);
  for (let i = 0; i < 14; i++)
    kit.box(
      'black',
      [0.0004 + (i % 3) * 0.0003, 0.0001, 0.0042],
      [0.0225 + i * 0.0009, 0.0023, 0.0045]
    );
  for (let i = 0; i < 3; i++)
    kit.box(
      'grey',
      [0.019 - i * 0.004, 0.0001, 0.0012],
      [0.004 - i * 0.002, 0.0023, -0.0028 + i * 0.0028]
    );
  for (let i = 0; i < 7; i++)
    kit.cap(
      'card',
      [0.001, 0.0006, 0.0006],
      [-0.034 + (i % 2) * 0.0024, 0.0008, -0.0082 + i * 0.0026],
      { taper: 0.95 }
    );
}

/** Seven-segment digits, `at` is the right end of the base line. */
function digits(kit: Kit, text: string, [x, y, z]: Vec3, h: number) {
  const on: Record<string, string> = {
    '0': 'abcdef',
    '1': 'bc',
    '2': 'abged',
    '3': 'abgcd',
    '4': 'fgbc',
    '5': 'afgcd',
    '6': 'afgedc',
    '7': 'abc',
    '8': 'abcdefg',
    '9': 'abcdfg',
  };
  const w = h * 0.52;
  const t = h * 0.12;
  let right = x;
  for (const sign of [...text].reverse()) {
    if (sign === '.') {
      kit.box('accent', [t, t, 0.0004], [right + t * 1.4, y, z]);
      continue;
    }
    const cx = right - w / 2;
    for (const segment of on[sign] ?? '') {
      const flat = 'agd'.includes(segment);
      const row = { a: 1, g: 0.5, d: 0, f: 0.75, b: 0.75, e: 0.25, c: 0.25 }[segment]!;
      const side = 'fe'.includes(segment) ? -1 : 'bc'.includes(segment) ? 1 : 0;
      kit.box('accent', flat ? [w - t * 1.3, t, 0.0004] : [t, h / 2 - t * 1.3, 0.0004], [
        cx + (side * w) / 2,
        y + row * h - (flat ? t / 2 : (h / 2 - t * 1.3) / 2),
        z,
      ]);
    }
    right -= w + h * 0.36;
  }
}

function mouse(kit: Kit, colour: 'putty' | 'black', at: Vec3) {
  kit.at(at, -6, () => {
    const body: Sdf = (x, y, z) =>
      Math.max(ellipsoid([0, 0.004, 0.004], [0.031, 0.031, 0.057])(x, y, z), 0.0012 - y);
    kit.mesh(colour, skin(body, [-0.034, 0, -0.056], [0.034, 0.038, 0.064], 0.003));
    kit.box('rubber', [0.0008, 0.0012, 0.043], [0, 0.0302, -0.024], { tilt: [-26, 0, 0] });
    kit.cylinder('rubber', [0.0085, 0.0085, 0.006], [0.003, 0.0245, -0.024], {
      tilt: [0, 0, 90],
      segments: 24,
    });
    const side = colour === 'putty';
    kit.tube(
      side ? 'putty' : 'rubber',
      [
        [0, 0.006, -0.05],
        [0.004, 0.0035, -0.075],
        [-0.015, 0.0024, -0.12],
        [0.004, 0.0024, -0.18],
      ],
      0.0019,
      { steps: 40 }
    );
  });
}

/** Full keyboard with letters, arrows and number pad; the keys follow the usual staggering. */
function keyboard(kit: Kit, colour: 'putty' | 'greyLight', [x, y, z]: Vec3, width: number) {
  const units = 22.6;
  const u = width / units;
  const depth = u * 7.3;
  const old = colour === 'putty';
  const [low, high] = old ? [0.014, 0.027] : [0.005, 0.0095];
  kit.at([x, y, z], 0, () => {
    const profile: [number, number][] = [
      [-depth / 2, 0.001],
      [depth / 2, 0.001],
      [depth / 2, low],
      [-depth / 2, high],
    ];
    kit.extrude(colour, profile, width, [0, 0, 0], { turn: -90, bevel: old ? 0.003 : 0.0016 });
    const slope = (Math.atan2(high - low, depth) * 180) / Math.PI;
    kit.tipped([0, (low + high) / 2, 0], [slope, 0, 0], () => {
      const key = (left: number, row: number, wide = 1, tall = 1, dark = false) => {
        const h = old ? 0.0085 : 0.0032;
        kit.cap(
          old ? (dark ? 'greyLight' : 'white') : 'black',
          [(wide - 0.1) * u, h, (tall - 0.1) * u],
          [(left + wide / 2 - units / 2 + 0.3) * u, -0.0002, (row + tall / 2 - 3.15) * u],
          { taper: old ? 0.8 : 0.93 }
        );
      };
      const line = (row: number, left: number, widths: number[], dark: number[]) => {
        let at = left;
        widths.forEach((wide, i) => {
          key(at, row, wide, 1, dark.includes(i));
          at += wide;
        });
      };
      const ones = (n: number) => Array<number>(n).fill(1);
      key(0, 0, 1, 1, true);
      for (let i = 0; i < 12; i++) key(2 + i + Math.floor(i / 4) * 0.5, 0, 1, 1, i >= 4 && i < 8);
      line(1.25, 0, [...ones(13), 2], [13]);
      line(2.25, 0, [1.5, ...ones(12), 1.5], [0, 13]);
      line(3.25, 0, [1.75, ...ones(12), 1.25], [0, 13]);
      line(4.25, 0, [1.25, ...ones(11), 2.75], [0, 12]);
      line(5.25, 0, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25], [0, 1, 2, 4, 5, 6, 7]);
      for (let c = 0; c < 3; c++) for (const r of [0, 1.25, 2.25]) key(15.25 + c, r, 1, 1, true);
      key(16.25, 4.25, 1, 1, true);
      for (let c = 0; c < 3; c++) key(15.25 + c, 5.25, 1, 1, true);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) key(18.5 + c, 2.25 + r);
      for (let c = 0; c < 4; c++) key(18.5 + c, 1.25, 1, 1, true);
      key(21.5, 2.25, 1, 2, true);
      key(21.5, 4.25, 1, 2, true);
      key(18.5, 5.25, 2);
      key(20.5, 5.25);
      if (old)
        for (let i = 0; i < 3; i++)
          kit.box(
            i ? 'grey' : 'accent',
            [0.004, 0.0004, 0.0018],
            [(19 + i * 1.1 - units / 2) * u, 0.0002, -2.65 * u]
          );
    });
  });
}
