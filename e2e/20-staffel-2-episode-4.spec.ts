import { expect, test, type Page } from '@playwright/test';
import {
  STAFFEL2_BASIS,
  anzahlImPager,
  befehl,
  erhebeVorwurf,
  flaeche,
  keinQuerscrollen,
  oeffneAkte,
  oeffneAnsicht,
  pager,
  rows,
  shot,
  vorwurfKnopf,
  waehleBelege,
} from './helpers/staffel2';

// Episode 4 „Der falsche Anhang“ komplett gegen die echte VM mit Bildschirm: Freigabe im
// Bildbetrachter lesen, Belege sichern, Vorlage richtigstellen, Vorwürfe und Neuladen.
// Ohne MISSION_VM laufen nur die übrigen E2E-Tests; eine übersprungene Probe ist kein Nachweis.
test.skip(!process.env.MISSION_VM, 'MISSION_VM ist nicht gesetzt.');
test.setTimeout(900_000);

const EPISODE4 = `${STAFFEL2_BASIS}?episode=4`;
const ANFANG = 'Zwei Uhr nachts bei der Rechenwerk Ostwind GmbH.';
const FALL = '~/faelle/04';

const KOPF = `head -n 1 ${FALL}/entwurf.tsv > ~/belege/anhang-kopf.txt`;
const GANZE_TABELLE = `cat ${FALL}/entwurf.tsv > ~/belege/anhang-kopf.txt`;
const AUDIT = `grep RW-3074 ${FALL}/aenderungen.tsv > ~/belege/anhang-audit.txt`;
const HALBE_REPARATUR = `sed -i 's/,kontakt//' ${FALL}/vorlage/export.conf`;
const REPARATUR = `sed -i 's/,kunden_ref//' ${FALL}/vorlage/export.conf`;

const FRAGE = {
  kennung: 'Welche Kennung hat Margits Freigabe? (RW-…)',
  spalten: 'Welche zwei Spalten im Entwurf sind nicht freigegeben?',
  konto: 'Welches Konto hat die Exportvorlage erweitert?',
} as const;

const PAGER = {
  kennung: 'Erledigt: Lies die Kennung der Freigabe ab',
  kopf: 'Erledigt: Sichere die Kopfzeile des Entwurfs',
  spalten: 'Erledigt: Finde die Spalten ohne Freigabe',
  audit: 'Erledigt: Sichere den Verlauf zur Freigabe',
  konto: 'Erledigt: Lies ab, wer die Vorlage erweitert hat',
  vorlage: 'Erledigt: Stelle die Exportvorlage richtig',
  falscheAntwort: 'Das passt nicht zu dem, was das System zeigt.',
  datenzeilen: 'Im Beleg stehen auch Datenzeilen',
  halb: 'das Margit nicht freigegeben hat',
  falschePerson: 'Diese Person passt nicht zu deinen Belegen.',
  zuWenig: 'Die Person könnte stimmen, aber die Begründung trägt noch nicht.',
  wieder: 'Der Vorwurf ist wieder möglich.',
  offen: 'Der Vorwurf sitzt. Bevor der Fall abgeschlossen ist',
  richtig: 'Das passt zusammen: Margit hat nur Messwerte freigegeben.',
} as const;

async function bereit(page: Page): Promise<void> {
  const consent = page.locator('#cookie-banner');
  if (await consent.isVisible()) {
    await consent.getByRole('button', { name: 'Ablehnen', exact: true }).click();
  }
  await expect(page.getByTestId('v86-status')).toContainText('echtes Linux', { timeout: 240_000 });
  await expect(pager(page)).toContainText(ANFANG, { timeout: 240_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
}

async function starte(page: Page, breite = 1440, hoehe = 1000): Promise<void> {
  await page.setViewportSize({ width: breite, height: hoehe });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(EPISODE4);
  await bereit(page);
}

async function waehleSpur(page: Page, name: 'Freigabe' | 'Vorlage'): Promise<void> {
  await oeffneAkte(page);
  await page.getByRole('button', { name: new RegExp(`${name}.*Schritten`) }).click();
  // Schmal liegt die offene Fallakte über dem Terminal.
  if ((page.viewportSize()?.width ?? 0) < 760) {
    await page.getByRole('button', { name: 'Fallakte', exact: true }).click();
  }
}

/**
 * Sendet eine Antwort, bis die erwartete Meldung im Pager steht. Die Engine bricht eine Prüfung nach
 * 30 s ab und bittet um einen neuen Versuch; auf einem ausgelasteten Rechner kommt das vor.
 */
async function antworte(page: Page, frage: string, text: string, meldung: string): Promise<void> {
  await expect(async () => {
    const knopf = page.getByRole('button', { name: 'Antworten', exact: true });
    await expect(knopf).toBeEnabled({ timeout: 45_000 });
    await page.getByLabel(frage).fill(text);
    await knopf.click();
    await expect(pager(page)).toContainText(meldung, { timeout: 45_000 });
  }).toPass({ timeout: 240_000 });
}

test('E4-1: Fall durchspielen, vom Ausdruck auf dem Bildschirm bis zum Abschluss', async ({
  page,
}) => {
  await starte(page);
  await expect(page.getByRole('heading', { level: 2, name: /^Episode 4/ })).toBeVisible();
  await shot(page, 'ep4-01-start');

  // Der Ausdruck steht nur als Bild im Gast.
  await flaeche(page, 'Terminal');
  await page.getByTestId('v86-terminal').click({ position: { x: 30, y: 30 } });
  await page.keyboard.type('bildschirm\n');
  await expect(rows(page)).toContainText('Bildschirm läuft', { timeout: 240_000 });
  await page.keyboard.type(
    `feh ${FALL}/freigabe.png & until xwininfo -root -tree | grep -q '"feh'; do sleep 1; done; echo BILD-$((40+2))\n`
  );
  await expect(rows(page)).toContainText('BILD-42', { timeout: 240_000 });
  await page.getByRole('tab', { name: 'Bildschirm', exact: true }).click();
  await expect(page.getByTestId('v86-bildschirm')).toBeVisible();
  await page.waitForTimeout(4_000);
  await shot(page, 'ep4-02-bildschirm-freigabe');

  await waehleSpur(page, 'Freigabe');
  await antworte(page, FRAGE.kennung, 'RW-3068', PAGER.falscheAntwort);
  await antworte(page, FRAGE.kennung, 'RW-3074', PAGER.kennung);

  await befehl(page, GANZE_TABELLE, { pager: PAGER.datenzeilen, timeout: 120_000 });
  await befehl(page, KOPF, { pager: PAGER.kopf, timeout: 120_000 });

  // Zu wenig Belege: richtige Person, aber nur die Kopfzeile.
  await waehleBelege(page, ['anhang-kopf']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.zuWenig, { timeout: 45_000 });
  await flaeche(page, 'Ansicht');
  await expect(vorwurfKnopf(page)).toBeDisabled({ timeout: 30_000 });
  await shot(page, 'ep4-03-zu-wenig-belege');

  await waehleSpur(page, 'Vorlage');
  await antworte(page, FRAGE.spalten, 'kontakt, kunden_ref', PAGER.spalten);
  await befehl(page, AUDIT, { pager: PAGER.audit, timeout: 120_000 });
  await expect(pager(page)).toContainText(PAGER.wieder, { timeout: 30_000 });

  // Falsche Person: Margit hat freigegeben, aber nichts erweitert.
  await waehleBelege(page, ['anhang-kopf', 'anhang-audit']);
  await shot(page, 'ep4-04-aktenwand');
  await erhebeVorwurf(page, 'Margit Ostwind');
  await expect(pager(page)).toContainText(PAGER.falschePerson, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  // Richtiger Vorwurf vor der Reparatur: Der Fall bleibt offen.
  await waehleBelege(page, ['anhang-kopf', 'anhang-audit']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.offen, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  await waehleSpur(page, 'Vorlage');
  await antworte(page, FRAGE.konto, 'timo', PAGER.konto);
  await befehl(page, HALBE_REPARATUR, { pager: PAGER.halb, timeout: 120_000 });
  await shot(page, 'ep4-05-halbe-reparatur');
  await befehl(page, REPARATUR);

  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
  const bereich = page.getByRole('region', { name: 'Fall gelöst' });
  await expect(bereich).toContainText('Der falsche Anhang');
  await expect(bereich).toContainText('Code: S2-E4-ANHANG');
  await expect(pager(page)).toContainText(PAGER.richtig);
  expect(await anzahlImPager(page, PAGER.vorlage)).toBe(1);
  await shot(page, 'ep4-06-abschluss');
});

test('E4-2: Neuladen mitten im Fall beginnt von vorn und bleibt lösbar; schmales Fenster', async ({
  page,
}) => {
  await starte(page, 390, 844);
  expect(await keinQuerscrollen(page)).toBe(true);
  await shot(page, 'ep4-07-schmal');
  await waehleSpur(page, 'Freigabe');
  await antworte(page, FRAGE.kennung, 'RW-3074', PAGER.kennung);
  await befehl(page, KOPF, { pager: PAGER.kopf, timeout: 120_000 });

  await page.reload();
  await bereit(page);
  expect(await anzahlImPager(page, PAGER.kopf)).toBe(0);
  await oeffneAnsicht(page, 'Aktenwand');
  await expect(page.getByText('Noch keine Dateien in ~/belege/.')).toBeVisible({ timeout: 30_000 });

  await waehleSpur(page, 'Freigabe');
  await antworte(page, FRAGE.kennung, '3074', PAGER.kennung);
  await befehl(page, KOPF, { pager: PAGER.kopf, timeout: 120_000 });
  await waehleSpur(page, 'Vorlage');
  await antworte(page, FRAGE.spalten, 'kunden_ref,kontakt', PAGER.spalten);
  await befehl(page, AUDIT, { pager: PAGER.audit, timeout: 120_000 });
  await waehleSpur(page, 'Vorlage');
  await antworte(page, FRAGE.konto, 'timo', PAGER.konto);
  await befehl(page, `${HALBE_REPARATUR}; ${REPARATUR}`, {
    pager: PAGER.vorlage,
    timeout: 120_000,
  });
  await waehleBelege(page, ['anhang-kopf', 'anhang-audit']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
});

test('E4-3: ein Doppelklick gleich nach „Linux bereit“ öffnet den Ordner', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(EPISODE4);
  const consent = page.locator('#cookie-banner');
  if (await consent.isVisible()) {
    await consent.getByRole('button', { name: 'Ablehnen', exact: true }).click();
  }
  await expect(page.getByText('Linux bereit')).toBeVisible({ timeout: 240_000 });
  await page.getByRole('tab', { name: 'Bildschirm', exact: true }).click();
  // Der Ordner „faelle“ im Fenster des Dateimanagers, gemessen am Gastbild von 1024 mal 768 Punkten.
  const bild = (await page.getByTestId('v86-bildschirm').boundingBox())!;
  const x = bild.x + (490 / 1024) * bild.width;
  const y = bild.y + (240 / 768) * bild.height;
  await page.mouse.move(x - 4, y - 4);
  await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.dblclick(x, y, { delay: 60 });
  await flaeche(page, 'Terminal');
  await page.getByTestId('v86-terminal').click({ position: { x: 30, y: 30 } });
  await page.keyboard.type(
    `until xwininfo -name faelle >/dev/null 2>&1; do sleep 1; done; echo ORDNER-$((40+2))\n`
  );
  await expect(rows(page)).toContainText('ORDNER-42', { timeout: 30_000 });
});
