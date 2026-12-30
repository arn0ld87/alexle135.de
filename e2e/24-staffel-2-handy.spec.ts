import { expect, type Page, test } from '@playwright/test';
import { befehl, startEpisode } from './helpers/staffel2';

// Handygrößen: Der Pager zeigt Schritt 1 vollständig, und keine Terminalzeile ragt über das Raster.
// Geist Mono macht aus „---“ schmale Ligaturen; xterm schob dadurch die letzten Zeichen aus dem Bild.
test.skip(!process.env.MISSION_VM, 'MISSION_VM ist nicht gesetzt.');
test.setTimeout(420_000);

/** „Schritt 1“ liegt vollständig im Textfeld des Pagers. */
async function schrittGanzSichtbar(page: Page) {
  const schritt = page.getByTestId('pager-text').getByText(/^Schritt 1:/);
  await expect(schritt).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() =>
      schritt.evaluate((el) => {
        const zeile = el.getBoundingClientRect();
        const feld = el.parentElement!.getBoundingClientRect();
        return zeile.top >= feld.top - 1 && zeile.bottom <= feld.bottom + 1;
      })
    )
    .toBe(true);
}

for (const groesse of [
  { width: 390, height: 844 },
  { width: 360, height: 740 },
  { width: 1440, height: 900 },
]) {
  test(`T24-1 ${groesse.width}x${groesse.height}: nichts ragt rechts heraus`, async ({ page }) => {
    await startEpisode(page, { episode: 0, ...groesse });

    if (groesse.width < 760) {
      await schrittGanzSichtbar(page);
      // Hin und zurück gedreht steht der Auftrag wieder an derselben Stelle.
      await page.setViewportSize({ width: groesse.height, height: groesse.width });
      await page.waitForTimeout(500);
      await page.setViewportSize(groesse);
      await schrittGanzSichtbar(page);
    }

    await befehl(page, 'printf "%0400d\\n" 0 | tr 0 -; ls -la ~');
    const ueberstand = await page.locator('.xterm-rows').evaluate((raster) => {
      const rand = raster.getBoundingClientRect().right;
      const rechts = [...raster.children].flatMap((zeile) =>
        [...zeile.children]
          .filter((s) => s.textContent?.trim())
          .map((s) => s.getBoundingClientRect().right)
      );
      return Math.max(...rechts) - rand;
    });
    expect(ueberstand).toBeLessThanOrEqual(0.5);
  });
}
