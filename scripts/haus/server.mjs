/** Small Vite server for the bake and the measuring scripts; independent of Astro and the database. */
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

// Vite comes with Astro and is no dependency of its own.
const astro = createRequire(import.meta.url).resolve('astro/package.json');
const { createServer } = await import(pathToFileURL(createRequire(astro).resolve('vite')).href);

export async function openTools() {
  const server = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    server: { port: 5310, strictPort: false, host: '127.0.0.1', hmr: false, watch: null },
    optimizeDeps: { include: ['three', 'three-mesh-bvh'], entries: ['scripts/haus/bake.html'] },
  });
  await server.listen();
  const { port } = server.httpServer.address();
  const browser = await openBrowser();
  return {
    origin: `http://127.0.0.1:${port}`,
    browser,
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}

/**
 * Chromium with the real graphics card instead of the software renderer. HAUS_CHROMIUM names another
 * browser binary, for machines where the matching Playwright browser is not installed.
 */
export const openBrowser = () =>
  chromium.launch({
    ...(process.env.HAUS_CHROMIUM
      ? { executablePath: process.env.HAUS_CHROMIUM }
      : { channel: 'chromium' }),
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-backgrounding-occluded-windows',
    ],
  });
