#!/usr/bin/env node
/**
 * Pictures of the running 3D view for checking by eye.
 * node scripts/haus/shots.mjs <origin> <folder> <path> [name=x,z,yaw,pitch[,y] …] [--phone] [--objects]
 *   [--show=station:post,article:<id>]  open these with their text
 *   [--clean=1440x720]                  the view alone, without menu and labels
 */
import { join } from 'node:path';
import { openBrowser } from './server.mjs';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [origin, folder, path, ...views] = args.filter((a) => !a.startsWith('--'));
const phone = flags.has('--phone');
const clean = [...flags].find((flag) => flag.startsWith('--clean='));
const [width, height] = clean ? clean.slice(8).split('x').map(Number) : [1440, 860];
const browser = await openBrowser();
try {
  const context = await browser.newContext(
    phone
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
        }
      : {
          viewport: { width, height },
          deviceScaleFactor: 1,
          reducedMotion: clean ? 'reduce' : 'no-preference',
        }
  );
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e.stack ?? e).slice(0, 900)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      console.log(m.type(), m.text().slice(0, 1200));
  });
  await page.goto(origin + path);
  await page.click('[data-haus-start]');
  await page.waitForSelector('#haus-buehne[data-bereit]', { timeout: 40000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({
    content: '#cookie-banner, astro-dev-toolbar, [data-haus-hinweis] { display: none !important; }',
  });
  if (clean)
    await page.addStyleTag({
      content:
        '#haus-buehne canvas { position: fixed !important; inset: 0; z-index: 9999; width: 100vw !important; height: 100vh !important; }',
    });
  if (clean) await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  // --tone=<three.js constant>,<exposure> tries another picture without a rebuild
  const tone = [...flags].find((flag) => flag.startsWith('--tone='));
  if (tone)
    await page.evaluate(([mapping, exposure]) => {
      const { renderer } = window.haus.view;
      renderer.toneMapping = mapping;
      renderer.toneMappingExposure = exposure;
      window.haus.view.touch();
    }, tone.slice(7).split(',').map(Number));
  const shot = (name) => page.screenshot({ path: join(folder, `${name}.png`) });
  if (!views.length && !flags.has('--objects')) await shot('start');
  for (const view of views) {
    const [name, numbers] = view.split('=');
    const [x, z, yaw, pitch, y = 1.62] = numbers.split(',').map(Number);
    await page.evaluate(
      ([x, y, z, yaw, pitch]) => {
        const r = Math.PI / 180;
        window.haus.view.look({ x, y, z, yaw: yaw * r, pitch: pitch * r });
      },
      [x, y, z, yaw, pitch]
    );
    await page.waitForTimeout(250);
    await shot(name);
  }
  if (flags.has('--objects')) {
    const ids = await page.evaluate(() => window.haus.projects);
    for (const id of ids) {
      await page.evaluate(
        (id) =>
          window.haus.view.focus({ kind: 'project', id }, { top: 0, right: 0, bottom: 0 }, true),
        id
      );
      await page.waitForTimeout(700);
      await page.locator('#haus-buehne canvas').screenshot({ path: join(folder, `o-${id}.png`) });
    }
  }
  const show = [...flags].find((flag) => flag.startsWith('--show='));
  for (const target of show?.slice(7).split(',') ?? []) {
    const [kind, id] = target.split(':');
    await page.evaluate((target) => window.haus.show3d(target), { kind, id });
    await page.waitForTimeout(3000);
    await shot(`${kind}-${id}`);
  }
} finally {
  await browser.close();
}
