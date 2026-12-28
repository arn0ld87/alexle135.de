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
  shot,
  vorwurfKnopf,
  waehleBelege,
} from './helpers/staffel2';

// Episode 5 „Der letzte Export“ komplett gegen die echte VM: Kennung und Übergabestand ablesen,
// Status und Prüfsumme sichern, Export in die Quarantäne, Vorwürfe und Neuladen.
// Ohne MISSION_VM laufen nur die übrigen E2E-Tests; eine übersprungene Probe ist kein Nachweis.
test.skip(!process.env.MISSION_VM, 'MISSION_VM ist nicht gesetzt.');
test.setTimeout(900_000);

const EPISODE5 = `${STAFFEL2_BASIS}?episode=5`;
const ANFANG = 'Zehn nach drei. Der Entwurf mit den Kundendaten war kein Versehen';
const AUSGANG = '~/faelle/05/ausgang';

const STATUS_VORSCHAU = 'cp ~/faelle/05/vorschau/info.txt ~/belege/export-status.txt';
const STATUS = `cp ${AUSGANG}/info.txt ~/belege/export-status.txt`;
const SHA = `sha256sum ${AUSGANG}/export-07.tsv > ~/belege/export-sha256.txt`;
const KOPIE = `cp ${AUSGANG}/export-07.tsv ~/quarantaene/`;
const VERSCHOBEN = `mv ${AUSGANG}/export-07.tsv ~/quarantaene/`;

const FRAGE = {
  paket: 'Welche Paketkennung steht im Ausgang?',
  uebergabe: 'Welchen Stand hat der Übergabebeleg?',
} as const;

const PAGER = {
  paket: 'Erledigt: Lies die Kennung des Pakets ab',
  status: 'Erledigt: Sichere den Status des Pakets',
  uebergabe: 'Erledigt: Prüfe, ob eine Übergabe belegt ist',
  sha: 'Erledigt: Sichere die Prüfsumme der Exportdatei',
  quarantaene: 'Erledigt: Verschiebe den Export in die Quarantäne',
  falscheAntwort: 'Das passt nicht zu dem, was das System zeigt.',
  vorschau: 'Im Beleg steht der Status der Vorschau.',
  kopie: 'in der Quarantäne nur eine Kopie',
  falschePerson: 'Diese Person passt nicht zu deinen Belegen.',
  zuWenig: 'Die Person könnte stimmen, aber die Begründung trägt noch nicht.',
  wieder: 'Der Vorwurf ist wieder möglich.',
  offen: 'Der Vorwurf sitzt. Bevor der Fall abgeschlossen ist',
  richtig: 'Ob jemand das Paket abgeholt hat, ist nicht belegt.',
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
  await page.goto(EPISODE5);
  await bereit(page);
}

async function waehleSpur(page: Page, name: 'Ausgang' | 'Sicherung'): Promise<void> {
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

test('E5-1: Fall durchspielen, mit Umwegen, vom Ausgang bis zum Abschluss', async ({ page }) => {
  await starte(page);
  await expect(page.getByRole('heading', { level: 2, name: /^Episode 5/ })).toBeVisible();
  // ADR 0008: Diese Episode lädt das kleine Image, einen Bildschirm gibt es nicht.
  await expect(page.getByRole('tab', { name: 'Bildschirm', exact: true })).toHaveCount(0);
  await shot(page, 'ep5-01-start');

  await waehleSpur(page, 'Ausgang');
  await befehl(page, `ls -l ${AUSGANG}; cat ~/faelle/05/*/info.txt`);
  await flaeche(page, 'Terminal');
  await shot(page, 'ep5-02-ausgang');
  await antworte(page, FRAGE.paket, 'EXPORT-07-PREVIEW', PAGER.falscheAntwort);
  await antworte(page, FRAGE.paket, 'EXPORT-07', PAGER.paket);
  await befehl(page, STATUS_VORSCHAU, { pager: PAGER.vorschau, timeout: 120_000 });
  await befehl(page, STATUS, { pager: PAGER.status, timeout: 120_000 });

  // Zu wenig Belege: richtige Person, aber nur der Status.
  await waehleBelege(page, ['export-status']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.zuWenig, { timeout: 45_000 });
  await flaeche(page, 'Ansicht');
  await expect(vorwurfKnopf(page)).toBeDisabled({ timeout: 30_000 });
  await shot(page, 'ep5-03-zu-wenig-belege');

  await waehleSpur(page, 'Sicherung');
  await befehl(page, SHA, { pager: PAGER.sha, timeout: 120_000 });
  await expect(pager(page)).toContainText(PAGER.wieder, { timeout: 30_000 });

  // Falsche Person: Margit hat Messwerte freigegeben, aber nichts bereitgestellt.
  await waehleBelege(page, ['export-status', 'export-sha256']);
  await shot(page, 'ep5-04-aktenwand');
  await erhebeVorwurf(page, 'Margit Ostwind');
  await expect(pager(page)).toContainText(PAGER.falschePerson, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  // Richtiger Vorwurf vor der Quarantäne: Der Fall bleibt offen.
  await waehleBelege(page, ['export-status', 'export-sha256']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(pager(page)).toContainText(PAGER.offen, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toHaveCount(0);

  await waehleSpur(page, 'Sicherung');
  await befehl(page, KOPIE, { pager: PAGER.kopie, timeout: 120_000 });
  await shot(page, 'ep5-05-nur-kopie');
  await befehl(page, VERSCHOBEN, { pager: PAGER.quarantaene, timeout: 120_000 });
  await waehleSpur(page, 'Ausgang');
  await antworte(page, FRAGE.uebergabe, 'bereitgestellt', PAGER.falscheAntwort);
  await antworte(page, FRAGE.uebergabe, 'offen', PAGER.uebergabe);

  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
  const bereich = page.getByRole('region', { name: 'Fall gelöst' });
  await expect(bereich).toContainText('Der letzte Export');
  await expect(bereich).toContainText('Code: S2-E5-EXPORT');
  await expect(pager(page)).toContainText(PAGER.richtig);
  await shot(page, 'ep5-06-abschluss');
});

test('E5-2: Neuladen mitten im Fall beginnt von vorn und bleibt lösbar; schmales Fenster', async ({
  page,
}) => {
  await starte(page, 390, 844);
  expect(await keinQuerscrollen(page)).toBe(true);
  await shot(page, 'ep5-07-schmal');
  await waehleSpur(page, 'Sicherung');
  await befehl(page, SHA, { pager: PAGER.sha, timeout: 120_000 });
  await befehl(page, VERSCHOBEN, { pager: PAGER.quarantaene, timeout: 120_000 });

  await page.reload();
  await bereit(page);
  expect(await anzahlImPager(page, PAGER.sha)).toBe(0);
  await oeffneAnsicht(page, 'Aktenwand');
  await expect(page.getByText('Noch keine Dateien in ~/belege/.')).toBeVisible({ timeout: 30_000 });

  // Diesmal erst verschieben, dann die Prüfsumme in der Quarantäne nehmen.
  await befehl(page, VERSCHOBEN);
  await waehleSpur(page, 'Sicherung');
  await befehl(page, 'sha256sum ~/quarantaene/* > ~/belege/export-sha256.txt', {
    pager: PAGER.sha,
    timeout: 120_000,
  });
  // Schon verschoben: Der nächste Schritt hakt sich ohne weiteres Enter ab.
  await expect(pager(page)).toContainText(PAGER.quarantaene, { timeout: 120_000 });
  // Auch ein vor der Antwort gesicherter Status zählt gleich nach ihr.
  await befehl(page, STATUS);
  await waehleSpur(page, 'Ausgang');
  await antworte(page, FRAGE.paket, 'export-07', PAGER.paket);
  await expect(pager(page)).toContainText(PAGER.status, { timeout: 120_000 });
  for (const meldung of [PAGER.sha, PAGER.quarantaene, PAGER.paket, PAGER.status]) {
    expect(await anzahlImPager(page, meldung), meldung).toBe(1);
  }
  await waehleSpur(page, 'Ausgang');
  await antworte(page, FRAGE.uebergabe, 'offen', PAGER.uebergabe);
  await waehleBelege(page, ['export-status', 'export-sha256']);
  await erhebeVorwurf(page, 'Timo Kessler');
  await expect(page.getByRole('heading', { name: 'Fall gelöst' })).toBeVisible({
    timeout: 120_000,
  });
});
