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

// Episode 6 „Zwei Uhren“ komplett gegen die echte VM: Uhren vergleichen, Originale sichern, die
// Zeitfolge in nano schreiben, angemeldetes Konto ablesen, Vorwürfe und Neuladen.
// Ohne MISSION_VM laufen nur die übrigen E2E-Tests; eine übersprungene Probe ist kein Nachweis.
test.skip(!process.env.MISSION_VM, 'MISSION_VM ist nicht gesetzt.');
test.setTimeout(900_000);

const EPISODE6 = `${STAFFEL2_BASIS}?episode=6`;
const ANFANG = 'Viertel nach vier. Timo hat zurückgerufen';
const FALL = '~/faelle/06';
const PAKETZEILE = `grep EXPORT-07 ${FALL}/server.tsv > ~/belege/zeit-originale.txt`;
const KONSOLE = `cat ${FALL}/konsole.tsv >> ~/belege/zeit-originale.txt`;
const FOLGE = [
  '2026-04-17T22:41:06Z ABMELDUNG margit',
  '2026-04-17T23:42:55Z ANMELDUNG timo',
  '2026-04-18T00:20:00Z EXPORT-07 timo',
  '2026-04-18T00:48:19Z ABMELDUNG timo',
  '2026-04-18T02:16:48Z ANMELDUNG margit',
];

const FRAGE = {
  ortszeit: 'Wie spät war es an der Konsole, als das Paket bereitgestellt wurde? (HH:MM)',
  angemeldet: 'Welches Konto war in diesem Moment an der Konsole angemeldet?',
} as const;

const PAGER = {
  ortszeit: 'Erledigt: Vergleiche die beiden Uhren',
  originale: 'Erledigt: Sichere die Originalzeilen beider Uhren',
  zeitfolge: 'Erledigt: Schreibe die Zeitfolge in UTC',
  angemeldet: 'Erledigt: Lies ab, wer angemeldet war',
  falscheAntwort: 'Das passt nicht zu dem, was das System zeigt.',
  konsoleFehlt: 'Im Beleg fehlen die Zeilen der Konsole.',
  nurZ: 'ist nur das Kennzeichen getauscht',
  falschePerson: 'Diese Person passt nicht zu deinen Belegen.',
  zuWenig: 'Die Person könnte stimmen, aber die Begründung trägt noch nicht.',
  wieder: 'Der Vorwurf ist wieder möglich.',
  offen: 'Der Vorwurf sitzt. Bevor der Fall abgeschlossen ist',
  richtig: 'Er hat nur zwei Uhren verglichen, als wäre es eine.',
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
  await page.goto(EPISODE6);
  await bereit(page);
}

async function waehleSpur(page: Page, name: 'Uhren' | 'Ablauf'): Promise<void> {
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

/** Schreibt die Zeitfolge so, wie der Auftrag es sagt: in nano, Strg+O, Enter, Strg+X. */
async function schreibeInNano(
  page: Page,
  zeilen: readonly string[],
  meldung: string,
  bild?: string
): Promise<void> {
  await flaeche(page, 'Terminal');
  await page.getByTestId('v86-terminal').click({ position: { x: 30, y: 30 } });
  await page.keyboard.type('rm -f ~/belege/zeitfolge.txt; nano ~/belege/zeitfolge.txt');
  await page.keyboard.press('Enter');
  // Schmal lässt nano seinen Namen im Kopf weg, die Tastenzeile unten bleibt.
  await expect(rows(page)).toContainText('Exit', { timeout: 60_000 });
  for (const zeile of zeilen) {
    await page.keyboard.type(zeile);
    await page.keyboard.press('Enter');
  }
  await expect(rows(page)).toContainText(zeilen[zeilen.length - 1], { timeout: 60_000 });
  if (bild) await shot(page, bild);
  await page.keyboard.press('Control+o');
  await page.waitForTimeout(1_500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1_500);
  await page.keyboard.press('Control+x');
  await expect(pager(page)).toContainText(meldung, { timeout: 120_000 });
}

test('E6-1: Fall durchspielen, mit Umwegen, von der Aussage bis zum Abschluss', async ({
  page,
}) => {
  await starte(page);
  await expect(page.getByRole('heading', { level: 2, name: /^Episode 6/ })).toBeVisible();
  // ADR 0008: Diese Episode lädt das kleine Image, einen Bildschirm gibt es nicht.
  await expect(page.getByRole('tab', { name: 'Bildschirm', exact: true })).toHaveCount(0);
  await shot(page, 'ep6-01-start');

  await waehleSpur(page, 'Uhren');
  await befehl(
    page,
    `clear; cd ${FALL}; cat aussage.txt uhren.txt; cat server.tsv konsole.tsv; cd`
  );
  await flaeche(page, 'Terminal');
  await shot(page, 'ep6-02-quellen');
  await antworte(page, FRAGE.ortszeit, '00:20', PAGER.falscheAntwort);
  await antworte(page, FRAGE.ortszeit, '02:20', PAGER.ortszeit);
  await befehl(page, PAKETZEILE, { pager: PAGER.konsoleFehlt, timeout: 120_000 });
  await befehl(page, KONSOLE, { pager: PAGER.originale, timeout: 120_000 });

  // Zu wenig Belege: richtige Person, aber nur die Originale.
  await waehleBelege(page, ['zeit-originale']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.zuWenig, { timeout: 45_000 });
  await flaeche(page, 'Ansicht');
  await expect(vorwurfKnopf(page)).toBeDisabled({ timeout: 30_000 });
  await shot(page, 'ep6-03-zu-wenig-belege');

  await waehleSpur(page, 'Ablauf');
  const nurZ = FOLGE.map((z, i) => (i === 1 ? '2026-04-18T01:42:55Z ANMELDUNG timo' : z));
  await schreibeInNano(page, nurZ, PAGER.nurZ);
  await schreibeInNano(page, FOLGE, PAGER.zeitfolge, 'ep6-04-nano');
  await expect(pager(page)).toContainText(PAGER.wieder, { timeout: 30_000 });

  // Falsche Person: Margit saß nur scheinbar an der Konsole.
  await waehleBelege(page, ['zeit-originale', 'zeitfolge']);
  await shot(page, 'ep6-05-aktenwand');
  await erhebeVorwurf(page, 'Margit Ostwind');
  await expect(pager(page)).toContainText(PAGER.falschePerson, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  // Richtiger Vorwurf vor dem letzten Schritt: Der Fall bleibt offen.
  await waehleBelege(page, ['zeit-originale', 'zeitfolge']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.offen, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  await waehleSpur(page, 'Ablauf');
  await antworte(page, FRAGE.angemeldet, 'margit', PAGER.falscheAntwort);
  await antworte(page, FRAGE.angemeldet, 'timo', PAGER.angemeldet);

  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
  const bereich = page.getByRole('region', { name: 'Fall gelöst' });
  await expect(bereich).toContainText('Zwei Uhren');
  await expect(bereich).toContainText('Code: S2-E6-UHREN');
  await expect(pager(page)).toContainText(PAGER.richtig);
  await shot(page, 'ep6-06-abschluss');
});

test('E6-2: Neuladen mitten im Fall beginnt von vorn und bleibt lösbar; schmales Fenster', async ({
  page,
}) => {
  await starte(page, 390, 844);
  expect(await keinQuerscrollen(page)).toBe(true);
  await shot(page, 'ep6-07-schmal');
  await waehleSpur(page, 'Ablauf');
  await schreibeInNano(page, FOLGE, PAGER.zeitfolge, 'ep6-08-schmal-nano');
  expect(await keinQuerscrollen(page)).toBe(true);

  await page.reload();
  await bereit(page);
  expect(await anzahlImPager(page, PAGER.zeitfolge)).toBe(0);
  await oeffneAnsicht(page, 'Aktenwand');
  await expect(page.getByText('Noch keine Dateien in ~/belege/.')).toBeVisible({ timeout: 30_000 });

  // Diesmal erst die Originale sichern: Nach der Antwort zählt der Beleg ohne weiteres Enter.
  await befehl(page, `${PAKETZEILE}; ${KONSOLE}`);
  await waehleSpur(page, 'Uhren');
  await antworte(page, FRAGE.ortszeit, '2:20 Uhr', PAGER.ortszeit);
  await expect(pager(page)).toContainText(PAGER.originale, { timeout: 120_000 });
  await waehleSpur(page, 'Ablauf');
  await befehl(
    page,
    `printf '%s\\n' ${FOLGE.map((z) => `'${z}'`).join(' ')} > ~/belege/zeitfolge.txt`,
    { pager: PAGER.zeitfolge, timeout: 120_000 }
  );
  await waehleSpur(page, 'Ablauf');
  await antworte(page, FRAGE.angemeldet, 'Timo', PAGER.angemeldet);
  for (const meldung of [PAGER.ortszeit, PAGER.originale, PAGER.zeitfolge, PAGER.angemeldet]) {
    expect(await anzahlImPager(page, meldung), meldung).toBe(1);
  }
  await waehleBelege(page, ['zeit-originale', 'zeitfolge']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
  await shot(page, 'ep6-09-schmal-abschluss');
});
