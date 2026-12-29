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

// Episode 7 „Die Übergabe“ komplett gegen die echte VM: Messwerte bereitstellen, Kopfzeilen sichern,
// Bericht mit nano, sed und echo ausfüllen, Vorwürfe, Staffelende, Neuladen und schmales Fenster.
// Ohne MISSION_VM laufen nur die übrigen E2E-Tests; eine übersprungene Probe ist kein Nachweis.
test.skip(!process.env.MISSION_VM, 'MISSION_VM ist nicht gesetzt.');
test.setTimeout(900_000);

const EPISODE7 = `${STAFFEL2_BASIS}?episode=7`;
const ANFANG = 'Halb sechs. Draußen wird es hell';
const FALL = '~/faelle/07';
const BERICHT = `${FALL}/bericht/uebergabe.md`;

const PAKET_FALSCH = `cp ${FALL}/akte/05-export-07.tsv ${FALL}/betrieb/testausgang/`;
const PAKET_WEG = `rm ${FALL}/betrieb/testausgang/*`;
const TESTAUSGANG = `cp ${FALL}/freigabe/messwerte.tsv ${FALL}/betrieb/testausgang/`;
const NUR_EINE = `head -n 1 ${FALL}/betrieb/testausgang/messwerte.tsv > ~/belege/finale-spalten.txt`;
const ZWEITE = `head -n 1 ${FALL}/akte/05-export-07.tsv >> ~/belege/finale-spalten.txt`;
const SPALTEN = `head -n 1 ${FALL}/betrieb/testausgang/messwerte.tsv ${FALL}/akte/05-export-07.tsv > ~/belege/finale-spalten.txt`;
const UEBERGABE = `cp ${BERICHT} ~/belege/finale-uebergabe.txt`;

const FRAGE_KENNUNG = 'Unter welcher Kennung lief das Löschskript? (RW-…)';

const PAGER = {
  testausgang: 'Erledigt: Stelle die freigegebenen Messwerte bereit',
  spalten: 'Erledigt: Sichere die Spalten von Messwerten und Paket',
  kennung: 'Erledigt: Finde die Kennung des Löschskripts',
  bericht: 'Erledigt: Fülle den Bericht aus',
  uebergabe: 'Erledigt: Lege den Bericht zu den Belegen',
  falscheAntwort: 'Das passt nicht zu dem, was das System zeigt.',
  paketFalsch: 'Spalten, die Margit nicht freigegeben hat',
  nurEine: 'Im Beleg fehlt die Kopfzeile des Pakets',
  halb: 'Im Bericht fehlt noch ein Wert für: empfang, freigabe.',
  zuViel: 'Hinter empfang: steht mehr, als die Akte hergibt.',
  falschePerson: 'Diese Person passt nicht zu deinen Belegen.',
  zuWenig: 'Die Person könnte stimmen, aber die Begründung trägt noch nicht.',
  wieder: 'Der Vorwurf ist wieder möglich.',
  richtig: 'Ob jemand das Paket erhalten hat, bleibt unbelegt.',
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
  await page.goto(EPISODE7);
  await bereit(page);
}

async function waehleSpur(page: Page, name: 'Testlauf' | 'Bericht'): Promise<void> {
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

/** Füllt Felder in nano aus: Zeile von oben ansteuern, ans Ende, Wert tippen, speichern, beenden. */
async function nano(page: Page, werte: readonly [zeile: number, wert: string][]): Promise<void> {
  await flaeche(page, 'Terminal');
  await page.getByTestId('v86-terminal').click({ position: { x: 30, y: 30 } });
  await page.keyboard.type(`nano ${BERICHT}`);
  await page.keyboard.press('Enter');
  await expect(rows(page)).toContainText('loeschskript:', { timeout: 60_000 });
  await expect(rows(page)).toContainText('GNU nano', { timeout: 60_000 });
  let zeile = 1;
  for (const [ziel, wert] of werte) {
    for (; zeile < ziel; zeile += 1) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.type(` ${wert}`);
    await expect(rows(page)).toContainText(wert, { timeout: 30_000 });
  }
}

async function nanoSpeichern(page: Page): Promise<void> {
  await page.keyboard.press('Control+o');
  await expect(rows(page)).toContainText('File Name to Write', { timeout: 30_000 });
  await page.keyboard.press('Enter');
  await expect(rows(page)).toContainText('Wrote', { timeout: 30_000 });
  await page.keyboard.press('Control+x');
}

async function erwarteStaffelende(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
  const bereich = page.getByRole('region', { name: 'Fall gelöst' });
  await expect(bereich).toContainText('Code: S2-E7-UEBERGABE');
  await expect(bereich).toContainText('Staffel 2 ist zu Ende.');
  await expect(page.getByRole('link', { name: /Weiter zu Episode/ })).toHaveCount(0);
}

test('E7-1: Finale durchspielen, mit Umwegen und nano, bis zum Staffelende', async ({ page }) => {
  await starte(page);
  await expect(page.getByRole('heading', { level: 2, name: /^Episode 7/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Bildschirm', exact: true })).toHaveCount(0);
  await shot(page, 'ep7-01-start');

  // Der Bericht zuerst: falsche Antwort, dann halb und zu viel ausgefüllt.
  await waehleSpur(page, 'Bericht');
  await befehl(page, `cat ${FALL}/akte/0[1-4]*.txt`);
  await antworte(page, FRAGE_KENNUNG, 'RW-1042', PAGER.falscheAntwort);
  await antworte(page, FRAGE_KENNUNG, 'RW-1051', PAGER.kennung);
  await nano(page, [
    [3, 'timo'],
    [4, 'nadia'],
  ]);
  await shot(page, 'ep7-02-nano');
  await nanoSpeichern(page);
  await expect(pager(page)).toContainText(PAGER.halb, { timeout: 120_000 });
  await shot(page, 'ep7-03-halb-ausgefuellt');
  await befehl(page, `echo "empfang: nein" >> ${BERICHT}`, {
    pager: PAGER.zuViel,
    timeout: 120_000,
  });
  await befehl(page, `sed -i 's/^empfang: nein/empfang: unbelegt/' ${BERICHT}`);
  await befehl(page, `echo "freigabe: RW-3074" >> ${BERICHT}`, {
    pager: PAGER.bericht,
    timeout: 120_000,
  });
  await befehl(page, UEBERGABE, { pager: PAGER.uebergabe, timeout: 120_000 });

  // Zu wenig Belege: richtige Person, aber nur der Bericht.
  await waehleBelege(page, ['finale-uebergabe']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.zuWenig, { timeout: 45_000 });
  await flaeche(page, 'Ansicht');
  await expect(vorwurfKnopf(page)).toBeDisabled({ timeout: 30_000 });
  await shot(page, 'ep7-04-zu-wenig-belege');

  await waehleSpur(page, 'Testlauf');
  await befehl(page, PAKET_FALSCH, { pager: PAGER.paketFalsch, timeout: 120_000 });
  await befehl(page, PAKET_WEG);
  await befehl(page, TESTAUSGANG, { pager: PAGER.testausgang, timeout: 120_000 });
  await befehl(page, NUR_EINE, { pager: PAGER.nurEine, timeout: 120_000 });
  await befehl(page, ZWEITE, { pager: PAGER.spalten, timeout: 120_000 });
  await expect(pager(page)).toContainText(PAGER.wieder, { timeout: 30_000 });

  // Falsche Person: Nadia hat Spuren gelöscht, aber keinen Export gepackt.
  await waehleBelege(page, ['finale-spalten', 'finale-uebergabe']);
  await shot(page, 'ep7-05-aktenwand');
  await erhebeVorwurf(page, 'Nadia Brem');
  await expect(pager(page)).toContainText(PAGER.falschePerson, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  // Ein falscher Vorwurf sperrt; vollständige Prüfungen (je Prompt) öffnen ihn spätestens wieder.
  await expect(async () => {
    await befehl(page, 'true');
    await flaeche(page, 'Ansicht');
    await expect(vorwurfKnopf(page)).toBeEnabled({ timeout: 15_000 });
  }).toPass({ timeout: 180_000 });
  await waehleBelege(page, ['finale-spalten', 'finale-uebergabe']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await erwarteStaffelende(page);
  await expect(pager(page)).toContainText(PAGER.richtig);
  await shot(page, 'ep7-06-abschluss');
});

test('E7-2: schmales Fenster, Neuladen beginnt von vorn, Bericht nur mit echo', async ({
  page,
}) => {
  await starte(page, 390, 844);
  expect(await keinQuerscrollen(page)).toBe(true);
  await shot(page, 'ep7-07-schmal');
  await waehleSpur(page, 'Testlauf');
  await befehl(page, TESTAUSGANG, { pager: PAGER.testausgang, timeout: 120_000 });
  await befehl(page, SPALTEN, { pager: PAGER.spalten, timeout: 120_000 });

  await page.reload();
  await bereit(page);
  expect(await anzahlImPager(page, PAGER.testausgang)).toBe(0);
  await oeffneAnsicht(page, 'Aktenwand');
  await expect(page.getByText('Noch keine Dateien in ~/belege/.')).toBeVisible({ timeout: 30_000 });

  // Alles vorab erledigt: Nach der Antwort zählen Bericht und Beleg ohne weiteres Enter.
  for (const zeile of [
    'export: timo',
    'loeschskript: nadia',
    'empfang: unbelegt',
    'freigabe: RW-3074',
  ]) {
    await befehl(page, `echo "${zeile}" >> ${BERICHT}`);
  }
  await befehl(page, UEBERGABE);
  await waehleSpur(page, 'Bericht');
  await antworte(page, FRAGE_KENNUNG, 'rw 1051', PAGER.kennung);
  await expect(pager(page)).toContainText(PAGER.uebergabe, { timeout: 120_000 });
  await waehleSpur(page, 'Testlauf');
  await befehl(page, TESTAUSGANG, { pager: PAGER.testausgang, timeout: 120_000 });
  await befehl(page, SPALTEN, { pager: PAGER.spalten, timeout: 120_000 });
  for (const meldung of [PAGER.kennung, PAGER.bericht, PAGER.uebergabe, PAGER.spalten]) {
    expect(await anzahlImPager(page, meldung), meldung).toBe(1);
  }
  await waehleBelege(page, ['finale-spalten', 'finale-uebergabe']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await erwarteStaffelende(page);
  expect(await keinQuerscrollen(page)).toBe(true);
  await shot(page, 'ep7-08-schmal-abschluss');
  // Die Schlussszene ist länger als das Fenster; ihr letzter Satz muss erreichbar sein.
  const letzterSatz = page.getByText('Staffel 2 ist zu Ende.').last();
  await letzterSatz.scrollIntoViewIfNeeded();
  await expect(letzterSatz).toBeInViewport();
  await shot(page, 'ep7-09-schmal-ende');
});
