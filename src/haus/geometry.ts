/** Geometry of the 3D view: unpacking baked files, small shapes built at runtime, merging. */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  type Matrix4,
  SRGBColorSpace,
} from 'three';
import type { AmbientCube, Group, HouseFile } from './house-file';
import { PLATE, PLATE_WIDTH } from './labels';

export function decode(
  { data }: HouseFile,
  group: Group,
  light: 'map' | 'openness'
): BufferGeometry {
  const { vertices: n, min, size } = group;
  const raw = new Uint16Array(data, group.position, n * 4);
  const position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) position[i * 3 + c] = min[c] + (raw[i * 4 + c] / 65535) * size[c];
  const uv = Float32Array.from(new Int16Array(data, group.uv, n * 2), (v) => v / 2048);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Int8Array(data, group.normal, n * 4), 4, true)
  );
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  const baked = new Uint16Array(data, group.light, n * 2);
  geometry.setAttribute(light === 'map' ? 'uv1' : 'openness', new BufferAttribute(baked, 2, true));
  const index = group.wide
    ? new Uint32Array(data, group.index, group.indices)
    : new Uint16Array(data, group.index, group.indices);
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** Move a model to its place and work out how much light reaches each of its corners. */
export function shade(
  geometry: BufferGeometry,
  at: Matrix4,
  cube: AmbientCube,
  slot: number
): BufferGeometry {
  const from = geometry.attributes.normal;
  const n = from.count;
  const normal = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    normal[i * 3] = from.getX(i);
    normal[i * 3 + 1] = from.getY(i);
    normal[i * 3 + 2] = from.getZ(i);
  }
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.applyMatrix4(at);
  const lit = new Float32Array(n * 4);
  const open = geometry.attributes.openness;
  for (let i = 0; i < n; i++) {
    const o = open ? open.getX(i) : 1;
    for (let axis = 0; axis < 3; axis++) {
      const v = normal[i * 3 + axis];
      const face = cube[axis * 2 + (v < 0 ? 1 : 0)];
      for (let c = 0; c < 3; c++) lit[i * 4 + c] += v * v * face[c] * o;
    }
    lit[i * 4 + 3] = slot;
  }
  geometry.setAttribute('lit', new BufferAttribute(lit, 4));
  geometry.deleteAttribute('openness');
  return geometry;
}

/** Merge geometries with the same attributes into one draw call. */
export function join(list: BufferGeometry[]): BufferGeometry {
  if (list.length === 1) return list[0];
  const out = new BufferGeometry();
  for (const [name, { itemSize }] of Object.entries(list[0].attributes)) {
    const total = list.reduce((sum, g) => sum + g.attributes[name].array.length, 0);
    const data = new Float32Array(total);
    let at = 0;
    for (const geometry of list) {
      data.set(geometry.attributes[name].array, at);
      at += geometry.attributes[name].array.length;
    }
    out.setAttribute(name, new BufferAttribute(data, itemSize));
  }
  const index: number[] = [];
  let base = 0;
  for (const geometry of list) {
    for (const i of geometry.index!.array) index.push(base + i);
    base += geometry.attributes.position.count;
  }
  out.setIndex(index);
  for (const geometry of list) geometry.dispose();
  return out;
}

export function rectangle(corners: number[][], normal: number[], uv: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array([...normal, ...normal, ...normal, ...normal]), 3)
  );
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

export const flat = (w: number, d: number, at: Matrix4): BufferGeometry =>
  rectangle(
    [
      [-w / 2, 0, d / 2],
      [w / 2, 0, d / 2],
      [w / 2, 0, -d / 2],
      [-w / 2, 0, -d / 2],
    ],
    [0, 1, 0],
    [0, 0, 1, 0, 1, 1, 0, 1]
  ).applyMatrix4(at);

export function plateGeometry(index: number, count: number): BufferGeometry {
  const { width, height, columns } = PLATE;
  const w = PLATE_WIDTH;
  const h = (w * height) / width;
  const rows = Math.max(1, Math.ceil(count / columns));
  const u = (index % columns) / columns;
  const v = 1 - (Math.floor(index / columns) + 1) / rows;
  return rectangle(
    [
      [-w / 2, -h / 2, 0],
      [w / 2, -h / 2, 0],
      [w / 2, h / 2, 0],
      [-w / 2, h / 2, 0],
    ],
    [0, 0, 1],
    [u, v, u + 1 / columns, v, u + 1 / columns, v + 1 / rows, u, v + 1 / rows]
  );
}

export function boxGeometry(w: number, h: number, d: number): BufferGeometry {
  const list: BufferGeometry[] = [];
  const [x, y, z] = [w / 2, h, d / 2];
  const square = [0, 0, 1, 0, 1, 1, 0, 1];
  list.push(
    rectangle(
      [
        [-x, 0, z],
        [x, 0, z],
        [x, y, z],
        [-x, y, z],
      ],
      [0, 0, 1],
      square
    )
  );
  list.push(
    rectangle(
      [
        [-x, y, z],
        [x, y, z],
        [x, y, -z],
        [-x, y, -z],
      ],
      [0, 1, 0],
      square
    )
  );
  list.push(
    rectangle(
      [
        [x, 0, z],
        [x, 0, -z],
        [x, y, -z],
        [x, y, z],
      ],
      [1, 0, 0],
      square
    )
  );
  list.push(
    rectangle(
      [
        [-x, 0, -z],
        [-x, 0, z],
        [-x, y, z],
        [-x, y, -z],
      ],
      [-1, 0, 0],
      square
    )
  );
  return join(list);
}

export function painted(
  size: [number, number],
  draw: (c: CanvasRenderingContext2D) => void
): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
