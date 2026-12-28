#!/usr/bin/env node

/**
 * Prüft nach `astro build`, ob die kritischen Dateien in dist/ liegen, und bricht sonst ab.
 * Eine .env, die in dist/ gelandet ist, wird gelöscht: Secrets kommen nur über Runtime-Env.
 */

import { existsSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

for (const file of ['client/.env', 'server/.env']) {
  const envPath = join(distDir, file);
  if (existsSync(envPath)) {
    unlinkSync(envPath);
    console.warn(`postbuild: .env aus dem Build entfernt: dist/${file}`);
  }
}

const criticalPaths = [
  'server/entry.mjs',
  'client/_astro',
  'client/sitemap-index.xml',
  'client/robots.txt',
];
const missing = criticalPaths.filter((path) => !existsSync(join(distDir, path)));

if (missing.length > 0) {
  console.error(`postbuild: Build unvollständig, es fehlen: ${missing.join(', ')}`);
  process.exit(1);
}

console.log(`postbuild: ${criticalPaths.length} kritische Pfade vorhanden`);
