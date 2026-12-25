import { expect, test } from '@playwright/test';

// 3D-Haus (docs/adr/0010): Die Seiten müssen ohne 3D vollständig sein, das 3D lädt erst nach dem
// Klick, und jedes Zimmer hat eine eigene Adresse mit funktionierender Zurück-Taste. In der CI
// zeichnet Chromium ohne Grafikkarte, deshalb die großzügigen Wartezeiten und reduzierte Bewegung.

const BEREIT = '#haus-buehne[data-bereit]';

test.describe('ohne 3D', () => {
  test.use({ javaScriptEnabled: false });

  test('Flur und Werkstatt zeigen alle Inhalte als HTML', async ({ page }) => {
    await page.goto('/haus/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Werkstatt' })).toHaveAttribute(
      'href',
      '/haus/werkstatt/'
    );
    await expect(page.locator('[data-haus-start]')).toBeHidden();
    await page.goto('/haus/werkstatt/');
    expect(await page.locator('main h3 a[href^="/projekte/"]').count()).toBeGreaterThan(10);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/projekte\/$/);
  });
});

test.describe('mit 3D', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test.setTimeout(90_000);

  test('lädt 3D erst nach dem Klick', async ({ page }) => {
    const geladen: string[] = [];
    page.on('request', (request) => geladen.push(new URL(request.url()).pathname));
    await page.goto('/haus/');
    await expect(page.locator('[data-haus-start]')).toBeVisible();
    expect(geladen.filter((path) => /^\/haus\/.+\.|\/house\./.test(path))).toEqual([]);
    await page.locator('[data-haus-start]').click();
    await expect(page.locator(BEREIT)).toBeAttached({ timeout: 45_000 });
    expect(geladen.some((path) => /^\/haus\/flur-.+\.bin$/.test(path))).toBe(true);
  });

  test('Menü, Adresse, Zurück-Taste und Verlassen', async ({ page }) => {
    await page.goto('/haus/');
    await page.locator('[data-haus-start]').click();
    await expect(page.locator(BEREIT)).toBeAttached({ timeout: 45_000 });
    const zimmer = page.getByRole('navigation', { name: 'Zimmer' });

    await zimmer.getByRole('link', { name: 'Werkstatt' }).click();
    await expect(page).toHaveURL(/\/haus\/werkstatt\/$/);
    await expect(page.locator('[data-haus-ort]')).toHaveText('Werkstatt');

    await page.locator('[data-haus-liste] summary').click();
    await page.getByRole('button', { name: /^FiSi GUI/ }).click();
    const tafel = page.locator('[data-haus-tafel]');
    await expect(tafel.getByRole('heading')).toContainText('FiSi GUI');
    await expect(tafel.getByRole('link', { name: 'Projekt ansehen' })).toHaveAttribute(
      'href',
      '/projekte/fisi-gui/'
    );
    await page.keyboard.press('Escape');
    await expect(tafel).toBeHidden();

    await page.goBack();
    await expect(page).toHaveURL(/\/haus\/$/);
    await expect(page.locator('[data-haus-ort]')).toHaveText('Flur');
    await expect(page.locator(BEREIT)).toBeAttached();

    await page.getByRole('button', { name: '3D verlassen' }).click();
    await expect(page.locator('#haus-buehne')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('inert');
    await expect(page.locator('[data-haus-start]')).toBeFocused();
  });
});
