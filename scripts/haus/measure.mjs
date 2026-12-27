/**
 * Loading weight and frame rate of the 3D house, measured against a running server:
 * node scripts/haus/measure.mjs http://localhost:4321 [--phone]
 * The phone is an emulation (screen size, touch, processor slowed down four times), the graphics
 * card stays that of this computer. A real phone has to confirm its numbers.
 */
import { gzipSync } from 'node:zlib';
import { openBrowser } from './server.mjs';

const [origin] = process.argv.slice(2);
const phone = process.argv.includes('--phone');
const browser = await openBrowser();
const context = await browser.newContext(
  phone
    ? {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }
);
const page = await context.newPage();
if (phone) {
  const devtools = await context.newCDPSession(page);
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

let phase = 'page';
const weight = { page: {}, first: {}, later: {} };
const phases = new Map();
page.on('request', (request) => {
  // the other rooms follow the hall by themselves
  if (phase === 'first' && /\/haus\/(?!flur-)[a-z]+-[^/]+$/.test(request.url())) phase = 'later';
  phases.set(request, phase);
});
page.on('response', async (response) => {
  const at = phases.get(response.request()) ?? phase;
  const path = new URL(response.url()).pathname;
  if (!response.url().startsWith(origin)) return;
  const body = await response.body().catch(() => null);
  if (!body) return;
  // text goes over the line compressed, everything else is packed already
  const size = /\.(js|css|json|svg)$|\/$/.test(path) ? gzipSync(body).length : body.length;
  weight[at][path] = size;
});
const sum = (list) => `${(Object.values(list).reduce((a, b) => a + b, 0) / 1e6).toFixed(2)} MB`;

await page.goto(`${origin}/haus/`, { waitUntil: 'networkidle' });
phase = 'first';
const start = Date.now();
await page.click('[data-haus-start]');
await page.waitForSelector('#haus-buehne[data-bereit]', { timeout: 40_000 });
const ready = Date.now() - start;
await page.waitForTimeout(4000);
// films do not show up as responses here, so the logo animation is added by its announced length
const film = await page.evaluate(() => window.haus.view.video?.src);
if (film)
  weight.first[new URL(film).pathname] = Number(
    (await context.request.head(film)).headers()['content-length']
  );

const frames = (action) =>
  page.evaluate(async (run) => {
    const { view } = window.haus;
    view.stats.always = true;
    view.touch();

    new Function('view', run)(view);
    const before = view.stats.frames;
    const gaps = [];
    const begin = performance.now();
    await new Promise((resolve) => {
      let last = begin;
      const next = (now) => {
        gaps.push(now - last);
        last = now;
        if (now - begin < 4000) requestAnimationFrame(next);
        else resolve();
      };
      requestAnimationFrame(next);
    });
    gaps.sort((a, b) => a - b);
    const time = (performance.now() - begin) / 1000;
    view.stats.always = false;
    return {
      fps: Math.round((view.stats.frames - before) / time),
      slowest: `${gaps.at(-1).toFixed(0)} ms`,
      drawCalls: view.stats.calls,
      triangles: view.stats.triangles,
    };
  }, action);

console.log(phone ? 'phone (emulated)' : 'desktop');
console.log('page without 3D ', sum(weight.page));
console.log('first room      ', sum(weight.first), `ready after ${ready} ms`);
console.log('other rooms     ', sum(weight.later));
console.log(
  Object.entries({ ...weight.first, ...weight.later })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([path, size]) => `  ${(size / 1e3).toFixed(0).padStart(5)} kB ${path}`)
    .join('\n')
);
console.log('hall, walking   ', await frames('view.walkTo({ x: 1.4, z: 3 })'));
console.log('into workshop   ', await frames('view.walkTo({ x: -5.4, z: 4.6 })'));
console.log(
  'workshop, turning',
  await frames(
    'let a = -1; const t = setInterval(() => (a += 0.02, view.look({ yaw: a })), 16); setTimeout(() => clearInterval(t), 3900)'
  )
);
const canvas = await page.evaluate(() => {
  const { width, height } = document.querySelector('#haus-buehne canvas');
  return `${width} x ${height}`;
});
console.log('drawn pixels    ', canvas);
await browser.close();
