// Cookie-Banner nach echter ClientRouter-Navigation: Das Banner-Script läuft pro
// Browser-Session nur einmal, das Banner selbst wird bei jedem Seitenwechsel ersetzt.
import { expect, type Page, test } from '@playwright/test';

type Marked = Window & { __ohneReload?: boolean; gtagInitialized?: boolean };

const banner = (page: Page) => page.locator('#cookie-banner');
const openSettings = (page: Page) => page.locator('[data-open-cookie-settings]').click();
const consent = (page: Page) => page.evaluate(() => localStorage.getItem('cookie-consent'));

/** Alle gtag-Aufrufe eines Typs, z. B. ['event', 'page_view']. */
const gtagCalls = (page: Page, ...prefix: string[]) =>
  page.evaluate(
    (wanted) =>
      window.dataLayer
        .map((entry) => Array.from(entry as ArrayLike<unknown>))
        .filter((entry) => wanted.every((value, index) => entry[index] === value)),
    prefix
  );

/** Klickt einen Link und stellt sicher, dass der ClientRouter statt eines Reloads navigiert. */
async function navigate(page: Page, path: string): Promise<void> {
  await page.evaluate(() => {
    (window as Marked).__ohneReload = true;
    document.addEventListener('astro:page-load', () => (document.body.dataset.geladen = 'ja'), {
      once: true,
    });
  });
  await page.locator(`a[href="${path}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(page.locator('body')).toHaveAttribute('data-geladen', 'ja');
  expect(await page.evaluate(() => (window as Marked).__ohneReload)).toBe(true);
}

test.describe('Cookie-Banner mit ClientRouter', () => {
  test.beforeEach(async ({ page }) => {
    // Nichts an Google senden. Ohne PUBLIC_GA_MEASUREMENT_ID im Build fehlt gtag,
    // deshalb derselbe Aufzeichner wie in GoogleAnalytics.astro.
    await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
    await page.addInitScript(() => {
      window.dataLayer = [];
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer.push(arguments);
      };
    });
    await page.goto('/');
  });

  test('ohne Entscheidung bleibt das Banner nach dem Seitenwechsel sichtbar und bedienbar', async ({
    page,
  }) => {
    await expect(banner(page)).toBeVisible();
    await navigate(page, '/blog/');
    await expect(banner(page)).toBeVisible();

    await page.locator('#cookie-accept').click();
    await expect(banner(page)).toBeHidden();
    expect(await consent(page)).toBe('granted');
    expect(await gtagCalls(page, 'event', 'page_view')).toHaveLength(1);
  });

  test('Cookie-Einstellungen öffnen das Banner nach mehreren Seitenwechseln erneut', async ({
    page,
  }) => {
    await page.locator('#cookie-reject').click();
    await navigate(page, '/blog/');
    await expect(banner(page)).toBeHidden();
    await navigate(page, '/kontakt/');
    await expect(banner(page)).toBeHidden();

    await openSettings(page);
    await expect(banner(page)).toBeVisible();
    await page.locator('#cookie-accept').click();
    await expect(banner(page)).toBeHidden();
    expect(await consent(page)).toBe('granted');
    expect(await gtagCalls(page, 'consent', 'update')).toHaveLength(2);
    expect(await gtagCalls(page, 'event', 'page_view')).toHaveLength(1);

    await openSettings(page);
    await page.locator('#cookie-reject').click();
    await expect(banner(page)).toBeHidden();
    expect(await consent(page)).toBe('denied');
    expect(await gtagCalls(page, 'consent', 'update')).toHaveLength(3);
    expect(await gtagCalls(page, 'event', 'page_view')).toHaveLength(1);

    // Nur im Build mit Mess-ID: genau ein config (= page_view) je Seite.
    if (await page.evaluate(() => (window as Marked).gtagInitialized)) {
      expect(await gtagCalls(page, 'config')).toHaveLength(3);
    }
  });

  test('erneutes Akzeptieren zählt den Seitenaufruf nicht doppelt', async ({ page }) => {
    await page.locator('#cookie-accept').click();
    await openSettings(page);
    await page.locator('#cookie-accept').click();
    await expect(banner(page)).toBeHidden();
    expect(await gtagCalls(page, 'event', 'page_view')).toHaveLength(1);
  });
});
