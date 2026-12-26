// @vitest-environment node
// CodeHack läuft auf eigener Subdomain mit eigener CSP. Die Tests des Spiels prüfen gegen die CSP
// in apps/codehack/scripts/serve.ts, live setzt sie Traefik. Beide müssen gleich bleiben.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const compose = readFileSync('docker-compose.prod.yml', 'utf8');
const serve = readFileSync('apps/codehack/scripts/serve.ts', 'utf8');

const label = (name: string) =>
  compose
    .split('\n')
    .find((line) => line.includes(`${name}=`))
    ?.split(`${name}=`)[1]
    .replace(/["']$/, '');

describe('Traefik für CodeHack', () => {
  it('setzt dieselbe CSP, gegen die das Spiel getestet ist', () => {
    const tested = serve.match(/const csp =\s+"([^"]+)"/)?.[1];
    expect(tested).toContain("'wasm-unsafe-eval'");
    expect(
      label('alexle135-codehack-headers.headers.customResponseHeaders.Content-Security-Policy')
    ).toBe(tested);
  });

  it('gibt die gelockerte CSP nur an die Subdomain', () => {
    const routers = compose
      .split('\n')
      .filter((line) => /routers\.[\w-]+\.middlewares=.*alexle135-codehack-headers/.test(line))
      .map((line) => line.match(/routers\.([\w-]+)\./)![1]);
    expect(routers).toEqual(['alexle135-codehack', 'alexle135-codehack-dateien']);
    for (const router of routers)
      expect(label(`routers.${router}.rule`)).toMatch(/^Host\(`codehack\.alex-schneider\.dev`\)/);
  });
});
