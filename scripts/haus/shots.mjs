#!/usr/bin/env node
/**
 * Pictures of the running 3D view for checking by eye.
 * node scripts/haus/shots.mjs <origin> <folder> <path> [name=x,z,yaw,pitch[,y] …] [--phone] [--objects]
 */
import { join } from 'node:path';
import { openBrowser } from './server.mjs';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [origin, folder, path, ...views] = args.filter((a) => !a.startsWith('--'));
const phone = flags.has('--phone');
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
      : { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 }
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
    content: '#cookie-banner, [data-haus-hinweis] { display: none !important; }',
  });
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
      await page.evaluate((id) => window.haus.view.focus(id, { right: 0, bottom: 0 }, true), id);
      await page.waitForTimeout(700);
      await page.locator('#haus-buehne canvas').screenshot({ path: join(folder, `o-${id}.png`) });
    }
  }
} finally {
  await browser.close();
}
