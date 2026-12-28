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

  test('die übrigen Zimmer zeigen ihre Inhalte als HTML', async ({ page }) => {
    // Die Bibliothek zeigt jeden veröffentlichten Artikel, gemessen am Suchindex statt an einer festen Zahl.
    const index = (await (await page.request.get('/api/search.json')).json()) as {
      type: string;
      url: string;
    }[];
    const artikel = index.filter((entry) => entry.type === 'blog').map((entry) => entry.url);
    expect(artikel.length).toBeGreaterThan(0);
    await page.goto('/haus/bibliothek/');
    const regal = await page
      .locator('main a[href^="/blog/"]:not([href="/blog/"])')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    const ohneSchraegstrich = (url: string | null) => (url ?? '').replace(/\/$/, '');
    expect(new Set(regal.map(ohneSchraegstrich))).toEqual(new Set(artikel.map(ohneSchraegstrich)));
    await page.goto('/haus/serverraum/');
    await expect(page.locator('main')).toContainText('Heimserver');
    await page.goto('/haus/wohnzimmer/');
    await expect(page.locator('main a[href="/ueber-mich/"]').first()).toBeVisible();
    await page.goto('/haus/briefkasten/');
    await expect(page.locator('main a[href^="mailto:"]').first()).toBeVisible();
  });

  test('die Startseite verlinkt das Haus und jedes Zimmer', async ({ page }) => {
    await page.goto('/');
    const abschnitt = page.locator('#haus');
    await expect(abschnitt.getByRole('link', { name: 'Zum Haus' })).toHaveAttribute(
      'href',
      '/haus/'
    );
    expect(await abschnitt.locator('ul a').count()).toBe(5);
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

  test('Artikel im Regal und Nachricht am Briefkasten', async ({ page }) => {
    const gesendet: unknown[] = [];
    await page.route('**/api/contact', async (route) => {
      gesendet.push(route.request().postDataJSON());
      await route.fulfill({ json: { ok: true } });
    });
    await page.goto('/haus/bibliothek/');
    await page.locator('[data-haus-start]').click();
    await expect(page.locator(BEREIT)).toBeAttached({ timeout: 45_000 });
    const tafel = page.locator('[data-haus-tafel]');

    await page.locator('[data-haus-liste] summary').click();
    await page
      .locator('[data-haus-objekte]')
      .getByRole('button', { name: /FiSi GUI/ })
      .click();
    await expect(tafel.getByRole('link', { name: 'Artikel lesen' })).toHaveAttribute(
      'href',
      '/blog/fisi-gui-ihk-abschlussprojekt/'
    );

    await page
      .getByRole('navigation', { name: 'Zimmer' })
      .getByRole('link', { name: 'Briefkasten' })
      .click();
    await expect(page).toHaveURL(/\/haus\/briefkasten\/$/);
    await tafel.getByLabel('Name').fill('Test Person');
    await tafel.getByLabel('E-Mail').fill('test@example.com');
    await tafel.getByLabel('Nachricht').fill('Hallo aus dem 3D-Haus.');
    await tafel.getByRole('button', { name: 'Nachricht senden' }).click();
    await expect(page.locator('[data-haus-gesendet]')).toBeVisible();
    expect(gesendet).toEqual([
      {
        name: 'Test Person',
        email: 'test@example.com',
        message: 'Hallo aus dem 3D-Haus.',
        website: '',
      },
    ]);
  });
});
