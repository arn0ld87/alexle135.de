import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loadContent } from '../../src/content/load.ts';
import { newSave, type Save } from '../../src/save/schema.ts';

const { sources, tracks } = loadContent();
const answer = (id: string): string => sources.find(({ task }) => task.id === id)!.solution;
const bootcamp = sources.filter(({ task }) => task.track === 'bootcamp' && !task.boss);

let violations: string[];
test.beforeEach(async ({ page }) => {
  violations = [];
  page.on('console', (message) => {
    if (message.text().startsWith('csp-violation')) violations.push(message.text());
  });
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) => {
      // Chromium itself tries to set styles on text pasted into the editor. Blocking that is harmless.
      const pasted = event.effectiveDirective === 'style-src-attr' && !event.sourceFile && (event.target as Element).closest?.('.cm-content');
      if (!pasted) console.log(`csp-violation ${event.effectiveDirective} ${event.blockedURI} ${event.sourceFile}`);
    }),
  );
  page.on('pageerror', (error) => violations.push(String(error)));
});
test.afterEach(() => expect(violations).toEqual([]));

async function begin(page: Page, option = 'Ganz vorn'): Promise<void> {
  await page.goto('/');
  await page.getByRole('radio', { name: option }).check();
  await page.getByRole('button', { name: 'Losspielen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lernpfad' })).toBeFocused();
}

/** Writes into the editor the way a paste does, without the automatic closing brackets. */
async function write(page: Page, code: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Dein C#-Code' }).focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(code);
}

const check = (page: Page) => page.getByRole('button', { name: 'Prüfen' }).click();

async function expectAccessible(page: Page): Promise<void> {
  // Entry animations change the contrast for a moment. The blinking cursor never ends.
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => null)),
    ),
  );
  const { violations: found } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(found.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' | ')}`)).toEqual([]);
}

test('plays the whole bootcamp, beats the boss, and keeps it after a reload', async ({ page }) => {
  await begin(page);
  await page.getByRole('link', { name: 'Weiter mit: Erstes Signal' }).click();
  for (const { task, solution } of bootcamp) {
    await expect(page.getByRole('heading', { level: 1, name: task.title })).toBeVisible();
    await write(page, solution);
    await check(page);
    await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeFocused();
    await page.getByRole('link', { name: /^(Weiter|Zum Boss): / }).click();
  }
  await page.getByRole('button', { name: 'Antreten' }).click();
  await write(page, answer('tuersteher'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Tür offen' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Die Tür ist offen.' })).toBeVisible();
  await expect(page.getByText('Erfolg: Tür auf')).toBeVisible();

  // 596 XP for the tasks (each x1.95 and rounded) and 130 for the boss.
  await page.reload();
  await page.getByRole('link', { name: /^Level/ }).click();
  await expect(page.locator('dl')).toContainText(/XP\s*726/);
  await page.goto('/#/aufgabe/erstes-signal');
  await expect(page.getByRole('textbox', { name: 'Dein C#-Code' })).toContainText('Signal steht.');
});

test('explains a compile error and does not count it as an attempt', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, 'console.WriteLine("Signal steht.");');
  await check(page);
  await expect(page.getByRole('listitem').getByText('Meinst Du Console statt console?')).toBeVisible();
  await expect(page.getByText(/CS0103/)).toBeVisible();
  await page.getByRole('button', { name: 'Zeile 1' }).click();
  await expect(page.getByRole('textbox', { name: 'Dein C#-Code' })).toBeFocused();
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByText('Erster Versuch')).toBeVisible();
});

test('hidden tests catch a typed-in result, and a hint costs the bonus', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/wer-ist-da');
  await write(page, 'Console.WriteLine("Willkommen, Mia!");');
  await check(page);
  await expect(page.getByRole('heading', { name: '1 von 3 Tests bestanden' })).toBeVisible();
  await expect(page.getByText('Ich habe einen anderen Namen eingetippt.')).toBeVisible();
  await expect(page.getByText('Oleksandra')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tipp 1 von 3 zeigen' }).click();
  await write(page, answer('wer-ist-da'));
  await check(page);
  await expect(page.getByText('Plus 45 XP')).toBeAttached();
  await expect(page.getByText('Ohne Tipps', { exact: true })).toHaveCount(0);
});

test('stops an endless loop and stays usable', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, 'while (true) { }');
  await page.getByRole('button', { name: 'Ausführen' }).click();
  await page.getByRole('link', { name: 'Einstellungen' }).hover();
  await expect(page.getByText('Wahrscheinlich endet eine Schleife nie.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Erfolg freigeschaltet: Not-Aus')).toBeVisible();
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
});

test('running out of time costs nothing, and the boss can be tried again', async ({ page }) => {
  await page.clock.install();
  await begin(page, 'Hacker Bootcamp überspringen');
  await page.goto('/#/aufgabe/tuersteher');
  await page.getByRole('button', { name: 'Antreten' }).click();
  await expect(page.getByText('10:00')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tipps' })).toHaveCount(0);
  await write(page, 'string name = Console.ReadLine();');
  await page.clock.fastForward('10:01');
  await expect(page.getByText('Die Zeit ist um.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Neu antreten' }).click();
  await expect(page.getByText(/^(Restzeit )?(10:00|9:5\d)$/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Dein C#-Code' })).toContainText('string name');
});

test('the boss wins when the time runs out during a trial run', async ({ page }) => {
  await page.clock.install();
  await begin(page, 'Hacker Bootcamp überspringen');
  await page.goto('/#/aufgabe/tuersteher');
  await page.getByRole('button', { name: 'Antreten' }).click();
  await write(page, 'while (true) { }');
  await page.getByRole('button', { name: 'Ausführen' }).click();
  await expect(page.getByRole('button', { name: 'Läuft' })).toBeVisible();
  await page.clock.fastForward('10:01');
  await expect(page.getByText('Die Zeit ist um.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prüfen' })).toHaveCount(0);
});

test('impatient clicks do not start a second check', async ({ page }) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_framework/dotnet.js', async (route) => {
    await held;
    await route.continue();
  });
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await check(page);
  const waiting = page.getByRole('button', { name: 'C# startet noch' });
  await waiting.dispatchEvent('click');
  await page.getByRole('button', { name: 'Ausführen' }).dispatchEvent('click');
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  await expect(waiting).toBeVisible({ timeout: 1000 });
  release();
  await expect(page.getByRole('button', { name: 'Prüfen' })).toBeVisible();
  const attempts = await page.evaluate(() => JSON.parse(localStorage.getItem('codehack.save')!).tasks['erstes-signal'].attempts);
  expect(attempts).toBe(1);
});

test('hints can still be opened after solving', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
  await page.getByRole('button', { name: /^Tipp 1 von/ }).click();
  await expect(page.locator('.hints li')).toHaveCount(1);
  await page.getByRole('button', { name: /^Tipp 2 von/ }).click();
  await expect(page.locator('.hints li')).toHaveCount(2);
});

test('without the timer there is no clock', async ({ page }) => {
  await begin(page, 'Hacker Bootcamp überspringen');
  await page.goto('/#/aufgabe/tuersteher');
  await page.getByRole('checkbox', { name: 'Mit Timer spielen' }).uncheck();
  await page.getByRole('button', { name: 'Antreten' }).click();
  await expect(page.getByText('Restzeit')).toHaveCount(0);
});

test('a locked boss cannot be opened by its address', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/tuersteher');
  await expect(page.getByRole('heading', { level: 1, name: 'Lernpfad' })).toBeVisible();
});

test('exports, erases and imports the save', async ({ page }, info) => {
  page.on('dialog', (dialog) => dialog.accept());
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
  await page.goto('/#/einstellungen');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Als Datei speichern' }).click();
  const file = info.outputPath('save.json');
  await (await waiting).saveAs(file);
  await page.getByRole('button', { name: 'Spielstand löschen' }).click();
  await expect(page.getByRole('button', { name: 'Losspielen' })).toBeVisible();
  await page.goto('/#/einstellungen');
  await page.getByLabel('Spielstand-Datei').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"xp":1}') });
  await expect(page.getByText('kein gültiger Spielstand')).toBeVisible();
  await page.getByLabel('Spielstand-Datei').setInputFiles(file);
  await expect(page.getByText('Der Spielstand aus der Datei ist geladen.')).toBeVisible();
  await page.getByRole('link', { name: /^Level/ }).click();
  await expect(page.locator('dl')).toContainText(/XP\s*59/);
});

test('works with the keyboard alone', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  const editor = page.getByRole('textbox', { name: 'Dein C#-Code' });
  await write(page, answer('erstes-signal'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
  await editor.focus();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeFocused();
});

test('replaces the curly quotes phones type', async ({ page }) => {
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, 'x');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText('„');
  await expect(page.locator('.cm-content')).toHaveText('""');
});

test('checking before C# is ready waits for it', async ({ page }) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_framework/dotnet.js', async (route) => {
    await held;
    await route.continue();
  });
  await begin(page);
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByRole('button', { name: 'C# startet noch' })).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
});

test('recovers when C# could not be loaded at first', async ({ page }) => {
  await page.route('**/_framework/dotnet.js', (route) => route.abort());
  await begin(page);
  await expect(page.getByRole('alert')).toContainText('C# ließ sich nicht laden');
  await page.goto('/#/aufgabe/erstes-signal');
  await write(page, answer('erstes-signal'));
  await check(page);
  await expect(page.getByText('Dein Code ist gespeichert.').last()).toBeVisible();
  await page.unroute('**/_framework/dotnet.js');
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('signs that are hard to reach on a phone keyboard have buttons', async ({ page }) => {
    await begin(page);
    await page.goto('/#/aufgabe/rechnen-mit-ports');
    await write(page, 'int ports = 24');
    await page.getByRole('button', { name: ';', exact: true }).tap();
    await expect(page.locator('.cm-content')).toHaveText('int ports = 24;');
    await expect(page.getByRole('textbox', { name: 'Dein C#-Code' })).toBeFocused();
    await expectAccessible(page);
    const own = violations.length;
    await page.screenshot({ path: `build/shots/${test.info().project.name}-touch.png` });
    await page.waitForTimeout(50);
    violations.length = own;
  });
});

/** A save in which every track is open. */
async function openAll(page: Page, change: Partial<Save> = {}): Promise<void> {
  await page.goto('/icon.svg');
  await page.evaluate((save) => localStorage.setItem('codehack.save', save), JSON.stringify({ ...newSave(), startTrack: 9, ...change }));
}

test('the daily task counts once and is announced on the map', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
  await begin(page);
  await page.getByText('Heute für alle:').getByRole('link').click();
  await expect(page.getByText('Tagesaufgabe:')).toBeVisible();
  const title = await page.getByRole('heading', { level: 1 }).textContent();
  const { task, solution } = sources.find((source) => source.task.track === 'daily' && source.task.title === title)!;
  await write(page, solution);
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
  await expect(page.locator('dl')).toContainText(`+${task.xp}`);
  await page.getByRole('link', { name: 'Zum Lernpfad' }).click();
  await expect(page.getByText('Die Tagesaufgabe ist gelöst.')).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-27T10:00:00'));
  await page.goto('/#/heute');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(title!);
});

test('the shop sells looks, and the editor wears them after a reload', async ({ page }) => {
  await openAll(page, { bytes: 130 });
  await page.goto('/#/shop');
  await page.getByRole('button', { name: '250 Bytes: Flieder kaufen' }).click({ force: true });
  await expect(page.getByText('Für Flieder fehlen Dir noch 120 Bytes.')).toBeVisible();
  await page.getByRole('button', { name: '120 Bytes: Bernstein kaufen' }).click();
  await expect(page.getByText('Du hast 10 Bytes.')).toBeVisible();
  await page.goto('/#/aufgabe/erstes-signal');
  await page.reload();
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(23, 19, 12)');
});

test('runs only the own program, not the test, for tasks about methods', async ({ page }) => {
  await openAll(page);
  await page.goto('/#/aufgabe/zutaten-rein');
  await write(page, `${answer('zutaten-rein')}`.replace('Melde("Server", 92);', 'Melde("Toaster", 7);'));
  await page.getByRole('button', { name: 'Ausführen' }).click();
  await expect(page.locator('#output')).toHaveText('Router: 45 Grad\nToaster: 7 Grad');
});

test('a class passes in the interface, and a failing call is shown', async ({ page }) => {
  await openAll(page);
  await page.goto('/#/aufgabe/bauplan-fuer-einen-server');
  await write(page, answer('bauplan-fuer-einen-server').replace('GB RAM', 'GB'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Der Test ruft auf' })).toBeVisible();
  await write(page, answer('bauplan-fuer-einen-server'));
  await check(page);
  await expect(page.getByRole('heading', { name: 'Gelöst' })).toBeVisible();
});

const pages = [...tracks.flatMap((track) => track.tasks.map((task) => `aufgabe/${task.id}`)), 'heute'];
for (const part of [0, 1, 2])
  test(`every task page is accessible and fits a phone, part ${part + 1}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await openAll(page, { settings: { sound: false, bossTimer: false } });
    await page.goto('/');
    for (const path of pages.filter((_, i) => i % 3 === part)) {
      await page.goto(`/#/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
      const antreten = page.getByRole('button', { name: /Antreten|C# startet noch/ });
      if (await antreten.count()) await page.getByRole('button', { name: 'Antreten' }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
      await expectAccessible(page);
    }
  });

for (const width of [375, 1280])
  test(`every screen is accessible and fits at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const fits = async (name: string) => {
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(width);
      await page.evaluate(() => scrollTo(0, 0));
      // In WebKit, taking the screenshot itself adds a style element, which the CSP reports.
      const own = violations.length;
      await page.screenshot({ path: `build/shots/${test.info().project.name}-${width}-${name}.png`, fullPage: true });
      await page.waitForTimeout(50);
      violations.length = own;
    };
    await page.goto('/');
    await fits('1-start');
    await begin(page, 'Hacker Bootcamp überspringen');
    await fits('2-lernpfad');
    await page.goto('/#/aufgabe/rechnen-mit-ports');
    await page.getByRole('button', { name: 'Tipp 1 von 3 zeigen' }).click();
    await fits('3-aufgabe');
    await write(page, 'int ports = 24;\nint belegt = 17;\nint frei = ports - belegt\nConsole.WriteLine(frei);\n');
    await check(page);
    await expect(page.getByRole('listitem').getByText('Hier fehlt ein Semikolon')).toBeVisible();
    await fits('4-compilerfehler');
    await write(page, 'int ports = 24;\nint belegt = 17;\nConsole.WriteLine(ports - belegt);\nConsole.WriteLine(ports + 2);\n');
    await check(page);
    await expect(page.getByText('Zeile 2 weicht ab.')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '0 von 2 Tests bestanden.' })).toBeAttached();
    await fits('5-test-faellt-durch');
    await write(page, answer('rechnen-mit-ports'));
    await check(page);
    await expect(page.getByRole('link', { name: /^(Weiter|Zum Boss)/ })).toBeVisible();
    await page.waitForTimeout(900);
    await fits('6-geloest');
    await page.goto('/#/aufgabe/tuersteher');
    await fits('7-boss-intro');
    await page.getByRole('button', { name: 'Antreten' }).click();
    await write(page, sources.find(({ task }) => task.id === 'tuersteher')!.wrong[0]!.code);
    await check(page);
    // The status comes last, after every test is revealed.
    await expect(page.getByRole('status').filter({ hasText: '1 von 4 Tests bestanden.' })).toBeAttached();
    await fits('8-boss-kampf');
    await write(page, answer('tuersteher'));
    await check(page);
    await expect(page.getByRole('heading', { name: 'Tür offen' })).toBeVisible();
    await page.waitForTimeout(900);
    await fits('9-boss-besiegt');
    await page.goto('/#/profil');
    await fits('10-profil');
    await page.goto('/#/einstellungen');
    await fits('11-einstellungen');
    await page.goto('/#/shop');
    await fits('12-shop');
    await page.goto('/#/heute');
    await fits('13-tagesaufgabe');
  });
