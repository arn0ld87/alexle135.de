/** Lightmap layout and the binary format of the baked geometry. */
import * as THREE from 'three';
import { align4, blocksOf, squeeze, type Group, type HouseHeader } from '../../src/haus/house-file';
import { surface } from '../../src/haus/materials';
import type { Part } from './kit';

export interface Atlas {
  /** Lightmap coordinates per part and vertex, in texels. */
  coords: Float32Array[];
  density: number;
}

interface Chart {
  corners: { part: number; vertex: number; s: number; t: number }[];
  min: [number, number];
  size: [number, number];
}

/** Unfold parts into flat charts and pack them as densely as the square allows. */
export function layoutLightmap(parts: Part[], size: number, reservedRows: number): Atlas {
  const charts = parts.flatMap((part, index) => chartsOf(part, index));
  const merged = mergeNamed(charts, parts);
  let low = 4;
  let high = 400;
  let best: { x: number; y: number }[] | null = null;
  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2;
    const places = pack(merged, mid, size, size - reservedRows);
    if (places) {
      best = places;
      low = mid;
    } else high = mid;
  }
  if (!best) throw new Error('Lightmap too small');
  const coords = parts.map((part) => new Float32Array((part.position.length / 3) * 2));
  merged.forEach((chart, i) => {
    const [w, h] = cells(chart, low);
    for (const { part, vertex, s, t } of chart.corners) {
      coords[part][vertex * 2] = best![i].x + 0.5 + (w > 1 ? (s - chart.min[0]) * low : 0);
      coords[part][vertex * 2 + 1] = best![i].y + 0.5 + (h > 1 ? (t - chart.min[1]) * low : 0);
    }
  });
  return { coords, density: low };
}

const needsNoLight = (part: Part) => {
  const { glow } = surface(part.surface);
  return glow !== undefined;
};

function chartsOf(part: Part, index: number): Chart[] {
  const p = part.position;
  const count = p.length / 9;
  if (needsNoLight(part)) {
    const corners = Array.from({ length: count * 3 }, (_, vertex) => ({
      part: index,
      vertex,
      s: 0,
      t: 0,
    }));
    return [{ corners, min: [0, 0], size: [0, 0] }];
  }
  const axisOf = new Int8Array(count);
  const owner = new Map<string, number>();
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let f = 0; f < count; f++) {
    const o = f * 9;
    e1.set(p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]);
    e2.set(p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]);
    const n = e1.cross(e2).toArray();
    const size = n.map(Math.abs);
    const k = size.indexOf(Math.max(...size));
    axisOf[f] = k * 2 + (n[k] < 0 ? 1 : 0);
    for (let c = 0; c < 3; c++) {
      const v = o + c * 3;
      const key = `${axisOf[f]}|${Math.round(p[v] * 1e5)}|${Math.round(p[v + 1] * 1e5)}|${Math.round(p[v + 2] * 1e5)}`;
      const other = owner.get(key);
      if (other === undefined) owner.set(key, f);
      else parent[find(f)] = find(other);
    }
  }
  const groups = new Map<number, Chart>();
  for (let f = 0; f < count; f++) {
    const root = find(f);
    if (!groups.has(root)) groups.set(root, { corners: [], min: [0, 0], size: [0, 0] });
    const [s, t] = [0, 1, 2].filter((k) => k !== axisOf[f] >> 1);
    for (let c = 0; c < 3; c++) {
      const v = f * 3 + c;
      groups.get(root)!.corners.push({ part: index, vertex: v, s: p[v * 3 + s], t: p[v * 3 + t] });
    }
  }
  return [...groups.values()];
}

function mergeNamed(charts: Chart[], parts: Part[]): Chart[] {
  const named = new Map<string, Chart>();
  const out: Chart[] = [];
  for (const chart of charts) {
    const name = parts[chart.corners[0].part].chart;
    if (!name) out.push(chart);
    else if (named.has(name)) named.get(name)!.corners.push(...chart.corners);
    else {
      named.set(name, chart);
      out.push(chart);
    }
  }
  for (const chart of out) {
    let [s0, t0, s1, t1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { s, t } of chart.corners) {
      s0 = Math.min(s0, s);
      s1 = Math.max(s1, s);
      t0 = Math.min(t0, t);
      t1 = Math.max(t1, t);
    }
    // lie flat, that packs better
    if (t1 - t0 > s1 - s0) {
      for (const corner of chart.corners) [corner.s, corner.t] = [corner.t, corner.s];
      [s0, t0, s1, t1] = [t0, s0, t1, s1];
    }
    chart.min = [s0, t0];
    chart.size = [s1 - s0, t1 - t0];
  }
  return out;
}

/** Texels of a chart. Its outer texel centres sit exactly on its border. */
const cells = ({ size }: Chart, density: number): [number, number] => {
  const n = (length: number) =>
    length * density < 0.8 ? 1 : Math.ceil(length * density - 1e-3) + 1;
  return [n(size[0]), n(size[1])];
};

function pack(charts: Chart[], density: number, width: number, height: number) {
  const items = charts.map((chart, index) => {
    const [w, h] = cells(chart, density);
    return { index, w, h };
  });
  if (items.some(({ w }) => w > width)) return null;
  items.sort((a, b) => b.h - a.h || b.w - a.w);
  // skyline: lowest position that fits, from left to right
  const sky = new Int32Array(width);
  const places = new Array<{ x: number; y: number }>(charts.length);
  let cursor = 0;
  let shelf = { y: 0, h: 0 };
  for (const { index, w, h } of items) {
    if (cursor + w > width) {
      cursor = 0;
      shelf = { y: shelf.y + shelf.h, h: 0 };
    }
    // drop the chart onto what lies below, it may be lower than the shelf line
    let y = 0;
    for (let x = cursor; x < cursor + w; x++) y = Math.max(y, sky[x]);
    if (y + h > height) return null;
    for (let x = cursor; x < cursor + w; x++) sky[x] = y + h;
    places[index] = { x: cursor, y };
    shelf.h = Math.max(shelf.h, h);
    cursor += w;
  }
  return places;
}

/** One draw call: all parts with the same surface and tag. `light` holds two values per vertex, 0..1. */
export function packHouse(
  parts: Part[],
  light: Float32Array[],
  header: Omit<HouseHeader, 'groups'>
): Uint8Array {
  const buckets = new Map<string, number[]>();
  parts.forEach((part, i) => {
    const key = `${part.surface}|${part.tag ?? ''}`;
    buckets.set(key, [...(buckets.get(key) ?? []), i]);
  });
  const blocks: Uint8Array[] = [];
  let offset = 0;
  const store = (data: ArrayBufferView): number => {
    const at = offset;
    const bytes = new Uint8Array(align4(data.byteLength));
    bytes.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    blocks.push(bytes);
    offset += bytes.length;
    return at;
  };
  const groups: Group[] = [];
  for (const list of buckets.values()) {
    const { surface: name, tag } = parts[list[0]];
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const i of list) {
      const p = parts[i].position;
      for (let k = 0; k < p.length; k += 3) box.expandByPoint(v.set(p[k], p[k + 1], p[k + 2]));
    }
    const min = box.min.toArray() as [number, number, number];
    const size = box
      .getSize(v)
      .toArray()
      .map((s) => Math.max(s, 1e-6)) as [number, number, number];
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const lit: number[] = [];
    const index: number[] = [];
    const seen = new Map<string, number>();
    for (const i of list) {
      const part = parts[i];
      for (let k = 0; k < part.position.length / 3; k++) {
        const row = [
          ...[0, 1, 2].map((c) =>
            Math.round(((part.position[k * 3 + c] - min[c]) / size[c]) * 65535)
          ),
          ...[0, 1, 2].map((c) => Math.round(part.normal[k * 3 + c] * 127)),
          ...[0, 1].map((c) =>
            Math.max(-32767, Math.min(32767, Math.round(part.uv[k * 2 + c] * 2048)))
          ),
          ...[0, 1].map((c) => Math.round(light[i][k * 2 + c] * 65535)),
        ];
        const key = row.join();
        let at = seen.get(key);
        if (at === undefined) {
          at = position.length / 4;
          seen.set(key, at);
          position.push(row[0], row[1], row[2], 0);
          normal.push(row[3], row[4], row[5], 0);
          uv.push(row[6], row[7]);
          lit.push(row[8], row[9]);
        }
        index.push(at);
      }
    }
    const vertices = position.length / 4;
    const wide = vertices > 65535;
    groups.push({
      surface: name,
      tag,
      vertices,
      indices: index.length,
      min,
      size,
      position: store(new Uint16Array(position)),
      normal: store(new Int8Array(normal)),
      uv: store(new Int16Array(uv)),
      light: store(new Uint16Array(lit)),
      index: store(wide ? new Uint32Array(index) : new Uint16Array(index)),
      wide,
    });
  }
  const body = new Uint8Array(offset);
  let filled = 0;
  for (const block of blocks) {
    body.set(block, filled);
    filled += block.length;
  }
  for (const group of groups)
    for (const { offset: from, count, stride, bytes } of blocksOf(group))
      squeeze(body.subarray(from, from + count * bytes), stride, bytes);
  const head = new TextEncoder().encode(JSON.stringify({ ...header, groups }));
  const start = align4(4 + head.length);
  const out = new Uint8Array(start + offset);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  out.set(body, start);
  return out;
}
