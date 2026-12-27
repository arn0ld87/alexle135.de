import { expect, test } from '@playwright/test';
import { loadContent } from '../../src/content/load.ts';

test.use({ serviceWorkers: 'allow' });

test('plays without a connection after the first visit', async ({ page, context, browserName }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Losspielen' }).click();
  await page.goto('/#/einstellungen');
  await expect(page.locator('#offline')).toContainText('Alles ist auf diesem Gerät gespeichert', { timeout: 40_000 });

  await context.setOffline(true);
  await page.reload();
  await page.goto('/#/aufgabe/erstes-signal');
  await page.getByRole('textbox', { name: 'Dein C#-Code' }).focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(loadContent().sources.find(({ task }) => task.id === 'erstes-signal')!.solution);
  await page.getByRole('button', { name: 'Prüfen' }).click();
  await expect(page.getByRole('heading', { name: 'Gelöst' }), browserName).toBeVisible({ timeout: 40_000 });
});
