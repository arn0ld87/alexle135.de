/**
 * Container for the baked geometry: gzip( u32 header length | JSON header | binary blocks ).
 * Written by scripts/haus/bake.mjs, read in the browser. Positions are quantised to 16 bits inside
 * the bounding box of a group, which is below 0.2 mm for the rooms of this house.
 */
import type { SurfaceName } from './materials';

export interface Group {
  surface: SurfaceName;
  /** Name of the text, screen or object the group belongs to. */
  tag?: string;
  vertices: number;
  indices: number;
  min: [number, number, number];
  size: [number, number, number];
  /** Byte offsets into the binary part. */
  position: number;
  normal: number;
  uv: number;
  /** Lightmap coordinates of a room, or ambient occlusion of an object. */
  light: number;
  index: number;
  wide: boolean;
}

/** Axis-aligned obstacle on the floor plan. */
export interface Obstacle {
  x: [number, number];
  z: [number, number];
}

/** Irradiance arriving from +x, -x, +y, -y, +z, -z. */
export type AmbientCube = [number, number, number][];

export interface HouseHeader {
  kind: 'room' | 'objects';
  /** Largest irradiance in the lightmap; stored values are square roots. */
  lightScale: number;
  groups: Group[];
  obstacles: Obstacle[];
  ambient: Record<string, AmbientCube>;
  /** Footprint and height of every object model. */
  sizes: Record<string, [number, number, number]>;
}

export interface HouseFile {
  header: HouseHeader;
  data: ArrayBuffer;
}

export async function readHouseFile(packed: ArrayBuffer): Promise<HouseFile> {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw = await new Response(stream).arrayBuffer();
  const length = new DataView(raw).getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(raw, 4, length))
  ) as HouseHeader;
  const data = raw.slice(align4(4 + length));
  for (const group of header.groups)
    for (const { offset, count, stride, bytes } of blocksOf(group))
      restore(new Uint8Array(data, offset, count * bytes), stride, bytes);
  return { header, data };
}

interface Block {
  offset: number;
  count: number;
  stride: number;
  bytes: 1 | 2 | 4;
}

/** The binary blocks of a group: how many numbers, how many per vertex, how many bytes each. */
export function blocksOf(group: Group): Block[] {
  const { vertices: n, indices, wide } = group;
  return [
    { offset: group.position, count: n * 4, stride: 4, bytes: 2 },
    { offset: group.normal, count: n * 4, stride: 4, bytes: 1 },
    { offset: group.uv, count: n * 2, stride: 2, bytes: 2 },
    { offset: group.light, count: n * 2, stride: 2, bytes: 2 },
    { offset: group.index, count: indices, stride: 1, bytes: wide ? 4 : 2 },
  ];
}

const view = (data: Uint8Array<ArrayBuffer>, bytes: Block['bytes']) => {
  const Numbers = bytes === 4 ? Uint32Array : bytes === 2 ? Uint16Array : Uint8Array;
  return new Numbers(data.buffer, data.byteOffset, data.length / bytes);
};

/**
 * Neighbouring vertices are alike, so differences compress far better than the numbers themselves.
 * Small negative steps become small positive numbers, and equal bytes are stored side by side.
 */
export function squeeze(
  data: Uint8Array<ArrayBuffer>,
  stride: number,
  bytes: Block['bytes']
): void {
  const numbers = view(data, bytes);
  const shift = 32 - bytes * 8;
  for (let i = numbers.length - 1; i >= 0; i--) {
    const step = ((numbers[i] - (i >= stride ? numbers[i - stride] : 0)) << shift) >> shift;
    numbers[i] = (step << 1) ^ (step >> 31);
  }
  const copy = data.slice();
  for (let i = 0; i < numbers.length; i++)
    for (let b = 0; b < bytes; b++) data[b * numbers.length + i] = copy[i * bytes + b];
}

/** Undoes `squeeze`. */
export function restore(
  data: Uint8Array<ArrayBuffer>,
  stride: number,
  bytes: Block['bytes']
): void {
  const count = data.length / bytes;
  const copy = data.slice();
  for (let i = 0; i < count; i++)
    for (let b = 0; b < bytes; b++) data[i * bytes + b] = copy[b * count + i];
  const numbers = view(data, bytes);
  for (let i = 0; i < count; i++) {
    const step = (numbers[i] >>> 1) ^ -(numbers[i] & 1);
    numbers[i] = step + (i >= stride ? numbers[i - stride] : 0);
  }
}

export const align4 = (offset: number): number => (offset + 3) & ~3;
