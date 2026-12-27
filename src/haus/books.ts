/** Books of the library: one per article, bound at runtime from what the website contains. */
import {
  BufferAttribute,
  BufferGeometry,
  type CanvasTexture,
  ImageLoader,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
} from 'three';
import type { HouseArticle } from './content';
import { join, rectangle, shade } from './geometry';
import type { AmbientCube } from './house-file';
import { font, paint, splitTitle, wrap } from './labels';
import type { RoomLight, Surfaces } from './shading';
import { BOOK_DEPTH, chance, COMPARTMENTS, type Book } from './shelf';

type Shelved = HouseArticle & { book: Book };

const SPINE = { width: 640, height: 112, columns: 4 };
const COVER = { width: 336, height: 479, columns: 4 };
/** Cloth and the colour printed on it; muted, so that the shelf stays calm. */
const CLOTH: readonly [cloth: string, print: string][] = [
  ['#23292e', '#e4e7e9'],
  ['#2f4a55', '#eaf0f2'],
  ['#8a8f90', '#15181a'],
  ['#c9c5b8', '#1b1e20'],
  ['#4a5a4c', '#eceeea'],
  ['#5d3a30', '#f1e9e4'],
  ['#3a4157', '#e9ebf1'],
  ['#a3a08f', '#17191a'],
  ['#74664f', '#f3eee4'],
];

const clothOf = (article: HouseArticle) =>
  CLOTH[Math.floor(chance(`${article.topic}·`) * CLOTH.length)];

export function bookMeshes(
  articles: readonly HouseArticle[],
  ambient: Record<string, AmbientCube>,
  light: RoomLight,
  surfaces: Surfaces,
  redraw: () => void
): Mesh[] {
  const books = articles.filter((article): article is Shelved => article.book !== undefined);
  if (!books.length) return [];
  const spines = Math.ceil(books.length / SPINE.columns);
  const shown = books.filter(({ book }) => book.open);
  const covers = Math.ceil(shown.length / COVER.columns);
  const cloth: BufferGeometry[] = [];
  const fronts: BufferGeometry[] = [];
  const pages: BufferGeometry[] = [];
  books.forEach((article, index) => {
    const { book } = article;
    const { place, open, thick, tall } = book;
    const at = new Matrix4()
      .makeRotationY((place.turn * Math.PI) / 180)
      .setPosition(place.x, place.y, place.z);
    const cube = ambient[COMPARTMENTS[book.compartment].id];
    const cell: Cell = {
      u: (index % SPINE.columns) / SPINE.columns,
      v: 1 - (Math.floor(index / SPINE.columns) + 1) / spines,
      w: 1 / SPINE.columns,
      h: 1 / spines,
    };
    const add = (list: BufferGeometry[], geometry: BufferGeometry) =>
      list.push(shade(geometry, at, cube, index));
    if (open) {
      const k = shown.indexOf(article);
      const w = 1 / COVER.columns;
      const [u, v] = [(k % COVER.columns) * w, 1 - (Math.floor(k / COVER.columns) + 1) / covers];
      add(fronts, faceOut(place.w, tall, [u, v, u + w, v + 1 / covers]));
      for (const part of slab(place.w, tall, thick, cell)) add(cloth, part);
      add(pages, block(place.w - 0.006, tall - 0.007, thick - 0.006, -thick / 2));
    } else {
      add(cloth, spine(thick, tall, cell));
      for (const part of boards(thick, tall, cell)) add(cloth, part);
      add(pages, block(thick - 0.005, tall - 0.007, BOOK_DEPTH - 0.008, -BOOK_DEPTH / 2));
    }
  });
  const bound = (texture: CanvasTexture): MeshStandardMaterial => {
    const material = surfaces.text(texture, light, 'corners', 0.03);
    material.transparent = false;
    material.depthWrite = true;
    material.roughness = 0.7;
    return material;
  };
  return [
    new Mesh(join(cloth), bound(spineTexture(books, spines))),
    new Mesh(join(fronts), bound(coverTexture(shown, covers, redraw))),
    new Mesh(join(pages), surfaces.create('paper', light, 'corners')),
  ];
}

// ---- shapes: front faces +z, the middle of the underside is the origin ---------------------------

interface Cell {
  u: number;
  v: number;
  w: number;
  h: number;
}

const open = (geometry: BufferGeometry, values: number[]): BufferGeometry =>
  geometry.setAttribute('openness', new BufferAttribute(new Float32Array(values), 1));

/** A spot of the cell that shows nothing but cloth. */
const plain = ({ u, v, w, h }: Cell): number[] => {
  const [a, b] = [u + w * 0.006, v + h * 0.5];
  return [a, b, a, b, a, b, a, b];
};

/** Rounded spine; its text runs from the bottom to the top. */
function spine(w: number, h: number, { u, v, w: cw, h: ch }: Cell): BufferGeometry {
  const steps = 8;
  const bulge = Math.min(0.006, w * 0.13);
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 - 1;
    const slope = (-4 * bulge * t) / w;
    const long = Math.hypot(1, slope);
    for (const y of [0, 1]) {
      position.push((t * w) / 2, y * h, bulge * (1 - t * t));
      normal.push(-slope / long, 0, 1 / long);
      uv.push(u + cw * y, v + ch * (1 - i / steps));
    }
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  // the joints beside the neighbours are darker
  return open(
    geometry,
    Array.from(
      { length: (steps + 1) * 2 },
      (_, i) => 1 - 0.55 * ((Math.floor(i / 2) / steps) * 2 - 1) ** 6
    )
  );
}

/** Both boards of a standing book: outside, top edge and the narrow front edge. */
function boards(w: number, h: number, cell: Cell): BufferGeometry[] {
  const d = BOOK_DEPTH;
  const uv = plain(cell);
  return [-1, 1].flatMap((s) => {
    const [x, inner] = [(s * w) / 2, s * (w / 2 - 0.0025)];
    const side = [
      [x, 0, s > 0 ? 0 : -d],
      [x, 0, s > 0 ? -d : 0],
      [x, h, s > 0 ? -d : 0],
      [x, h, s > 0 ? 0 : -d],
    ];
    const [a, b] = s > 0 ? [inner, x] : [x, inner];
    const top = [
      [a, h, 0],
      [b, h, 0],
      [b, h, -d],
      [a, h, -d],
    ];
    return [
      open(
        rectangle(side, [s, 0, 0], uv),
        side.map(([, , z]) => (z ? 0.12 : 0.5))
      ),
      open(rectangle(top, [0, 1, 0], uv), [0.75, 0.75, 0.3, 0.3]),
    ];
  });
}

const faceOut = (w: number, h: number, [u0, v0, u1, v1]: number[]): BufferGeometry =>
  open(
    rectangle(
      [
        [-w / 2, 0, 0],
        [w / 2, 0, 0],
        [w / 2, h, 0],
        [-w / 2, h, 0],
      ],
      [0, 0, 1],
      [u0, v0, u1, v0, u1, v1, u0, v1]
    ),
    [0.85, 0.85, 1, 1]
  );

/** Edges of a book that shows its front: cloth at the left, thin boards at the top. */
function slab(w: number, h: number, thick: number, cell: Cell): BufferGeometry[] {
  const uv = plain(cell);
  const x = w / 2;
  const side = (s: number, z0: number, z1: number) =>
    open(
      rectangle(
        [
          [s * x, 0, s > 0 ? z0 : z1],
          [s * x, 0, s > 0 ? z1 : z0],
          [s * x, h, s > 0 ? z1 : z0],
          [s * x, h, s > 0 ? z0 : z1],
        ],
        [s, 0, 0],
        uv
      ),
      [0.7, 0.35, 0.35, 0.7]
    );
  const top = (z0: number, z1: number) =>
    open(
      rectangle(
        [
          [-x, h, z0],
          [x, h, z0],
          [x, h, z1],
          [-x, h, z1],
        ],
        [0, 1, 0],
        uv
      ),
      [0.8, 0.8, 0.6, 0.6]
    );
  const board = 0.0028;
  return [
    side(-1, 0, -thick),
    side(1, 0, -board),
    side(1, -thick + board, -thick),
    top(0, -board),
    top(-thick + board, -thick),
  ];
}

/** Pages: a block a little smaller than the boards. */
function block(w: number, h: number, d: number, z: number): BufferGeometry {
  const [x, q] = [w / 2, d / 2];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1];
  return join([
    open(
      rectangle(
        [
          [-x, h, z + q],
          [x, h, z + q],
          [x, h, z - q],
          [-x, h, z - q],
        ],
        [0, 1, 0],
        uv
      ),
      [0.75, 0.75, 0.3, 0.3]
    ),
    open(
      rectangle(
        [
          [x, 0, z + q],
          [x, 0, z - q],
          [x, h, z - q],
          [x, h, z + q],
        ],
        [1, 0, 0],
        uv
      ),
      [0.7, 0.35, 0.35, 0.7]
    ),
  ]);
}

// ---- printing --------------------------------------------------------------------------------------

function spineTexture(books: Shelved[], rows: number): CanvasTexture {
  const { width, height, columns } = SPINE;
  return paint(width * columns, height * rows, (c) =>
    books.forEach((article, i) => {
      const { thick, tall, open: shown } = article.book;
      const [cloth, print] = clothOf(article);
      c.save();
      c.translate((i % columns) * width, Math.floor(i / columns) * height);
      c.beginPath();
      c.rect(0, 0, width, height);
      c.clip();
      c.fillStyle = cloth;
      c.fillRect(0, 0, width, height);
      if (!shown) {
        // from here on in millimetres of the real spine
        c.scale(width / (tall * 1000), height / (thick * 1000));
        const [long, wide] = [tall * 1000, thick * 1000];
        c.fillStyle = print;
        c.globalAlpha = 0.75;
        for (const x of [9, long - 10]) c.fillRect(x, 0, 0.7, wide);
        c.globalAlpha = 1;
        const [name] = splitTitle(article.title);
        const room = long - 34;
        for (let size = 12.5; size > 5; size -= 0.5) {
          font(c, size, 600);
          const lines = wrap(c, name, room);
          const step = size * 1.08;
          if (lines.length * step > wide - 7) continue;
          lines.forEach((line, k) =>
            c.fillText(line, 17, wide / 2 + size * 0.35 + (k - (lines.length - 1) / 2) * step)
          );
          break;
        }
      }
      c.restore();
    })
  );
}

function coverTexture(books: Shelved[], rows: number, redraw: () => void): CanvasTexture {
  const { width: w, height: h, columns } = COVER;
  const pictures = new Map<string, HTMLImageElement>();
  const draw = (c: CanvasRenderingContext2D) =>
    books.forEach((article, i) => {
      const [cloth, print] = clothOf(article);
      c.save();
      c.translate((i % columns) * w, Math.floor(i / columns) * h);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      c.fillStyle = cloth;
      c.fillRect(0, 0, w, h);
      const picture = pictures.get(article.id);
      const high = article.image ? 210 : 0;
      if (picture) {
        const scale = Math.max(w / picture.width, high / picture.height);
        const [pw, ph] = [picture.width * scale, picture.height * scale];
        c.save();
        c.beginPath();
        c.rect(0, 0, w, high);
        c.clip();
        c.drawImage(picture, (w - pw) / 2, (high - ph) / 2, pw, ph);
        c.restore();
      }
      c.fillStyle = print;
      const [name, rest] = splitTitle(article.title);
      let y = high + 24;
      for (let size = 42; size > 14; size -= 1) {
        font(c, size, 600);
        const lines = wrap(c, name, w - 48);
        if (lines.some((line) => c.measureText(line).width > w - 48)) continue;
        const small = size * 0.62;
        font(c, small, 400);
        const more = rest ? wrap(c, rest, w - 48) : [];
        if (lines.length * size * 1.1 + more.length * small * 1.25 > h - high - 78) continue;
        font(c, size, 600);
        for (const line of lines) c.fillText(line, 24, (y += size * 1.1));
        font(c, small, 400);
        y += small * 0.3;
        for (const line of more) c.fillText(line, 24, (y += small * 1.25));
        break;
      }
      font(c, 18, 400);
      c.fillText(article.date, 24, h - 24);
      // joint of the binding
      c.fillStyle = '#0000002e';
      c.fillRect(9, 0, 4, h);
      c.restore();
    });
  const texture = paint(w * columns, h * rows, draw);
  const context = (texture.image as HTMLCanvasElement).getContext('2d')!;
  const loader = new ImageLoader();
  // pictures arrive after the room itself, so they do not hold up the first view
  void Promise.allSettled(
    books.map(async ({ id, image }) => {
      if (image) pictures.set(id, await loader.loadAsync(image.src));
    })
  ).then(() => {
    draw(context);
    texture.needsUpdate = true;
    redraw();
  });
  return texture;
}
