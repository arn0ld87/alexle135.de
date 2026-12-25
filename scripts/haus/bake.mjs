#!/usr/bin/env node
/**
 * Builds the geometry of the 3D house and bakes its light: node scripts/haus/bake.mjs [--draft]
 * Name rooms to bake only these: node scripts/haus/bake.mjs --draft serverraum. Drafts and single
 * rooms keep the object models as they are.
 * Writes public/haus/*.bin, public/haus/*.webp and src/haus/baked.json. Needs a graphics card and
 * `cwebp`. Run it after changing rooms, furniture or lamps, never for new projects.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { openTools, ROOT } from './server.mjs';

const draft = process.argv.includes('--draft');
const out = join(ROOT, 'public/haus');
const rooms = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const options = {
  size: 1024,
  ...(draft ? { direct: 24, bounce: 12, final: 48 } : { direct: 256, bounce: 48, final: 640 }),
  rooms,
  objects: process.argv.includes('--objects') || (!draft && !rooms.length),
};
const list = join(ROOT, 'src/haus/baked.json');

const tools = await openTools();
try {
  const page = await tools.browser.newPage();
  page.on('pageerror', (error) => console.error(String(error.stack ?? error)));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning')
      console.error(message.text().slice(0, 1500));
  });
  await page.goto(`${tools.origin}/scripts/haus/bake.html`);
  await page.waitForFunction(() => 'bakeHouse' in window);
  const { geometry, light, log } = await page.evaluate((o) => window.bakeHouse(o), options);
  for (const line of log) console.log(line);

  const manifest = JSON.parse(readFileSync(list, 'utf8'));
  // the hall is only there for its light when single rooms are baked
  if (rooms.length && !rooms.includes('flur')) delete geometry.flur;
  const save = (name, extension, data) => {
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 8);
    const file = `${name}-${hash}.${extension}`;
    writeFileSync(join(out, file), data);
    console.log(`${file}  ${(data.length / 1024).toFixed(0)} KB`);
    return `/haus/${file}`;
  };
  const temp = mkdtempSync(join(tmpdir(), 'haus-'));
  for (const [name, data] of Object.entries(geometry)) {
    const packed = gzipSync(Buffer.from(data, 'base64'), { level: 9 });
    manifest[name] = { geometry: save(name, 'bin', packed) };
    if (!light[name]) continue;
    const png = join(temp, `${name}.png`);
    const webp = join(temp, `${name}.webp`);
    writeFileSync(png, Buffer.from(light[name].split(',')[1], 'base64'));
    execFileSync('cwebp', ['-quiet', '-q', '92', '-m', '6', '-sharp_yuv', png, '-o', webp]);
    manifest[name].light = save(`${name}-licht`, 'webp', readFileSync(webp));
  }
  rmSync(temp, { recursive: true });
  writeFileSync(list, `${JSON.stringify(manifest, null, 2)}\n`);
  const used = new Set(Object.values(manifest).flatMap((files) => Object.values(files)));
  for (const file of readdirSync(out))
    if (/\.(bin|webp)$/.test(file) && !used.has(`/haus/${file}`)) rmSync(join(out, file));
} finally {
  await tools.close();
}
