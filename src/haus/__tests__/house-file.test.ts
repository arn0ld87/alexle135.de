import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import baked from '../baked.json';
import { align4, blocksOf, restore, squeeze, type HouseHeader } from '../house-file';
import { PROJEKT_OBJEKTE } from '../objects';
import { SLOTS } from '../slots';

const file = (url: string) => resolve('public', url.slice(1));

function headerOf(url: string): { header: HouseHeader; size: number } {
  const raw = gunzipSync(readFileSync(file(url)));
  const length = raw.readUInt32LE(0);
  const header = JSON.parse(raw.subarray(4, 4 + length).toString()) as HouseHeader;
  return { header, size: raw.length - align4(4 + length) };
}

describe('squeeze und restore', () => {
  it.each([
    [1, new Int8Array([0, 127, -127, 0, 5, -128, 127, 1]), 4],
    [2, new Uint16Array([0, 65535, 32768, 1, 65535, 0, 12, 13]), 4],
    [2, new Int16Array([-32768, 32767, 0, -1]), 2],
    [4, new Uint32Array([0, 70000, 3, 4294967295, 2147483648, 1]), 1],
  ] as const)('stellen Zahlen mit %i Byte exakt wieder her', (bytes, numbers, stride) => {
    const original = new Uint8Array(numbers.buffer.slice(0));
    const data = original.slice();
    squeeze(data, stride, bytes);
    expect(data).not.toEqual(original);
    restore(data, stride, bytes);
    expect(data).toEqual(original);
  });
});

describe('gebackene Dateien', () => {
  it('liegen alle dort, wo das Verzeichnis sie nennt', () => {
    for (const entry of Object.values(baked))
      for (const url of Object.values(entry)) expect(existsSync(file(url)), url).toBe(true);
  });

  it('sind vollständig', () => {
    for (const { geometry } of Object.values(baked)) {
      const { header, size } = headerOf(geometry);
      for (const group of header.groups)
        for (const { offset, count, bytes } of blocksOf(group))
          expect(offset + count * bytes).toBeLessThanOrEqual(size);
    }
  });

  it('kennen jedes Objekt des Schemas und das Licht an jedem Platz', () => {
    const { header } = headerOf(baked.objekte.geometry);
    expect(Object.keys(header.sizes).sort()).toEqual([...PROJEKT_OBJEKTE].sort());
    const room = headerOf(baked.werkstatt.geometry).header;
    for (const { id } of SLOTS) expect(room.ambient[id]).toHaveLength(6);
  });
});
