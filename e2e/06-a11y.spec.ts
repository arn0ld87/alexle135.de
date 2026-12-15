// Kontrast und Bedienung der Startseite im echten Browser.
//
// Warum ein Browser-Spec: `pnpm check:a11y` läuft mit jsdom über die prerenderten
// HTML-Dateien, schaltet `color-contrast` deshalb ab und sieht SSR-Seiten gar nicht.
// Der Kontrast der dunklen Palette lässt sich nur mit echtem Layout und berechneten
// Farben prüfen. `axe-core` läuft hier mit genau einer Regel, `color-contrast`, ohne
// Ausnahme und ohne ausgeschlossene Elemente: Findet axe einen Verstoß, wird die Ursache
// an Tokens oder Aliasen behoben, nicht die Regel gelockert.
//
// Zusätzlich: die Grenze der Navigation bei 1024 px, Touch-Ziele der Kopfzeile, die
// Startseite bei 320 und 390 px (kein Überlauf), ohne JavaScript (jede Zeile ein Link,
// Kontaktformular mit Honeypot), das Hero-Bild (LCP, Priorität, keine Laufzeit-Transformation)
// und reduzierte Bewegung.
//
// Apps-Seiten und Missions-Apps (Plan 02-12): APP_PAGES ergänzt sechs Pfade; auf den beiden
// Missions-Apps nimmt der Lauf die Terminal-Insel aus, deren ANSI- und Zustandsfarben
// D-45 unverändert lässt.
//
// Admin-Bereich (Plan 02-12.1): ADMIN_PAGES ergänzt die vier geschützten Seiten und
// `/admin/login`; die vier geschützten Seiten prüfen denselben Lauf nach einer Anmeldung.
//
// Lokal braucht der Lauf DATABASE_URL und BETTER_AUTH_SECRET (globalSetup der Suite);
// ohne beide gilt der CI-Job „E2E“ als Nachweis.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loginAdminApi } from './helpers/adminAuth';

// Alphabetisch erster Beitrag mit eingezäuntem Code-Block: an ihm prüft der Kontrastlauf,
// ob die Shiki-Farben auf der Code-Fläche lesbar bleiben (D-14).
const CODE_POST = 'astro-pm2-deploy';

/** Pfad, den es nicht gibt: prüft die 404-Seite mit ihrem erwarteten Status. */
const NOT_FOUND_PATH = '/gibt-es-nicht/';

/** Erwarteter HTTP-Status je Pfad; nur die 404-Probe liefert 404. */
function expectedStatus(path: string): number {
  return path === NOT_FOUND_PATH ? 404 : 200;
}

const PAGES = [
  '/',
  '/blog/',
  `/blog/${CODE_POST}/`,
  '/design-system/',
  '/projekte/',
  '/projekte/compose-builder/',
  '/ueber-mich/',
  '/leistungen/',
  '/kompetenzen/',
  '/certifications/',
  '/fisi/',
  '/ai/',
  '/ki-agenten-lab/',
  '/kontakt/',
  '/status/',
  '/changelog/',
  '/legal/impressum/',
  '/legal/datenschutz/',
  NOT_FOUND_PATH,
];
// Apps-Seiten und Missions-Apps (Plan 02-12, D-45, DSGN-01). Auf den beiden Missions-Apps
// läuft die Prüfung nur außerhalb der Terminal-Insel: dort stehen die ANSI- und Zustandsfarben
// der Ausgabe, die D-45 unverändert lässt (siehe TERMINAL_ISLAND in
// src/tests/no-legacy-palette.test.ts).
const APP_PAGES = [
  '/apps/',
  '/apps/compose-builder/',
  '/apps/ihk-radar/',
  '/apps/roi-rechner/',
  '/projekte/terminal-missionen/app',
  '/projekte/windows-terminal-missionen/app',
];

// Admin-Bereich (Plan 02-12.1, D-18, D-45): die vier geschützten Seiten erben die Palette
// und werden nicht gestaltet, müssen aber in beiden Ansichten lesbar und bedienbar bleiben.
// Die Anmeldung läuft über den API-Helfer; `request` und `page` teilen keine Cookies, deshalb
// wandern sie einmal in den Browserkontext. `/admin/login` prüft derselbe Lauf ohne Anmeldung.
const ADMIN_PAGES = ['/admin/dashboard', '/admin/posts', '/admin/projects', '/admin/messages'];
const ADMIN_LOGIN_PATH = '/admin/login';

type AdminCookies = Awaited<ReturnType<APIRequestContext['storageState']>>['cookies'];
let adminCookies: AdminCookies | null = null;

/**
 * Meldet die Browserseite über die echte Login-API an (Cookies aus dem Request-Kontext).
 * Die Anmeldung läuft nur einmal je Worker; die Cookies werden für die weiteren Seiten
 * wiederverwendet. Der Login-Endpunkt erlaubt 10 Versuche je 15 Minuten und Adresse, und die
 * ganze Suite teilt sich diese Grenze (Rate-Limit nicht abschwächen).
 */
async function loginAdminPage(page: Page, request: APIRequestContext): Promise<void> {
  if (!adminCookies) {
    await loginAdminApi(request);
    adminCookies = (await request.storageState()).cookies;
  }
  await page.context().addCookies(adminCookies);
}

/** Element, das auf den Missions-Apps von der Kontrastprüfung ausgenommen wird. */
const TERMINAL_ISLAND_SELECTOR = 'astro-island';

function isIslandPage(path: string): boolean {
  return path.includes('-missionen/app');
}

const AXE_SOURCE = readFileSync(
  fileURLToPath(new URL('../node_modules/axe-core/axe.min.js', import.meta.url)),
  'utf8'
);

type AxeViolation = {
  id: string;
  impact?: string | null;
  nodes: { target: unknown[]; failureSummary?: string }[];
};

function collectPageErrors(page: Page): Error[] {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  return errors;
}

async function waitForReady(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
}

async function axeRuleViolations(
  page: Page,
  rules: string[],
  exclude: string[][] = []
): Promise<AxeViolation[]> {
  // evaluate mit Zeichenkette läuft über das Protokoll und unterliegt nicht der CSP der Seite.
  await page.evaluate(AXE_SOURCE);
  return page.evaluate(
    async ([ruleIds, excluded]) => {
      const axe = (
        window as unknown as {
          axe: {
            run: (ctx: Document | object, opts: object) => Promise<{ violations: AxeViolation[] }>;
          };
        }
      ).axe;
      // `exclude` gehört in das erste Argument (Kontext), nicht in die Optionen.
      const context = excluded.length > 0 ? { include: [['html']], exclude: excluded } : document;
      const result = await axe.run(context, {
        runOnly: { type: 'rule', values: ruleIds },
      });
      return result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          failureSummary: node.failureSummary,
        })),
      }));
    },
    [rules, exclude] as [string[], string[][]]
  );
}

async function contrastViolations(page: Page, exclude: string[][] = []): Promise<AxeViolation[]> {
  return axeRuleViolations(page, ['color-contrast'], exclude);
}

test.describe('Kontrast je Seite (color-contrast)', () => {
  for (const path of [...PAGES, ...APP_PAGES]) {
    test(`${path}: kein Kontrastverstoß`, async ({ page }) => {
      const pageErrors = collectPageErrors(page);
      const response = await page.goto(path);
      expect(response?.status(), `Status für ${path}`).toBe(expectedStatus(path));
      await waitForReady(page);

      const exclude: string[][] = isIslandPage(path) ? [[TERMINAL_ISLAND_SELECTOR]] : [];
      const violations = await contrastViolations(page, exclude);
      expect(
        violations,
        `color-contrast auf ${path}:\n${JSON.stringify(violations, null, 2)}`
      ).toEqual([]);
      expect(
        pageErrors,
        `Browser-Fehler: ${pageErrors.map((e) => e.message).join(', ')}`
      ).toHaveLength(0);
    });
  }
});

test.describe('Admin-Bereich je Seite (color-contrast)', () => {
  for (const path of [...ADMIN_PAGES, ADMIN_LOGIN_PATH]) {
    test(`${path}: kein Kontrastverstoß, Überschrift und Navigation sichtbar`, async ({
      page,
      request,
    }) => {
      const pageErrors = collectPageErrors(page);
      // `/admin/login` ist der einzige Pfad ohne Anmeldung; die vier anderen
      // liegen hinter src/middleware.ts und würden sonst zur Anmeldung umleiten.
      if (path !== ADMIN_LOGIN_PATH) await loginAdminPage(page, request);
      const response = await page.goto(path);
      expect(response?.status(), `Status für ${path}`).toBe(200);
      await waitForReady(page);

      // Der Bereich ist wirklich offen (nicht die Anmeldeseite) und trägt sein Grundgerüst.
      if (path !== ADMIN_LOGIN_PATH) {
        await expect(page.locator('#login-form'), `Anmeldeseite statt ${path}`).toHaveCount(0);
      }
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.locator('nav:visible').first()).toBeVisible();

      const violations = await contrastViolations(page);
      expect(
        violations,
        `color-contrast auf ${path}:\n${JSON.stringify(violations, null, 2)}`
      ).toEqual([]);
      expect(
        pageErrors,
        `Browser-Fehler: ${pageErrors.map((e) => e.message).join(', ')}`
      ).toHaveLength(0);
    });
  }
});

test.describe('Kopfzeile', () => {
  test('bei 1023 px Menü statt Leiste, bei 1024 px Leiste statt Menü', async ({ page }) => {
    const desktopNav = page.locator('nav[aria-label="Hauptnavigation"]');
    const mobileMenu = page.locator('#mobile-menu');

    await page.setViewportSize({ width: 1023, height: 800 });
    await page.goto('/blog/');
    await waitForReady(page);
    await expect(desktopNav).toBeHidden();
    await expect(mobileMenu).toBeVisible();

    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(desktopNav).toBeVisible();
    await expect(mobileMenu).toBeHidden();
  });

  test('bei 390 px: Menü öffnet ohne Skript-Zwang, jedes Ziel ist mindestens 44 px hoch', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await waitForReady(page);

    await page.locator('#mobile-menu summary').click();
    const links = page.locator('#mobile-menu a');
    await expect(links).toHaveCount(6);
    const heights = await links.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().height)
    );
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
    const summary = await page.locator('#mobile-menu summary').boundingBox();
    expect(summary?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('liegt nur auf der Startseite über dem Bild', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('.site-header').evaluate((el) => getComputedStyle(el).position)).toBe(
      'absolute'
    );
    await page.goto('/blog/');
    expect(await page.locator('.site-header').evaluate((el) => getComputedStyle(el).position)).toBe(
      'sticky'
    );
  });
});

test.describe('Startseite', () => {
  test('bei 320 und 390 px: kein horizontaler Überlauf, die H1 läuft nicht über', async ({
    page,
  }) => {
    for (const size of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto('/');
      await waitForReady(page);

      const metrics = await page.evaluate(() => {
        const width = window.innerWidth;
        const h1 = document.querySelector('h1');
        const offenders: string[] = [];
        document.querySelectorAll('body *').forEach((element) => {
          const rect = element.getBoundingClientRect();
          // Das Bild im Agora-Ausschnitt ragt gewollt über seine Fläche (overflow: hidden).
          if (element.closest('figure')) return;
          if (rect.width > 0 && rect.right > width + 0.5) {
            offenders.push(`${element.tagName.toLowerCase()}.${String(element.className)}`);
          }
        });
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: width,
          offenders: offenders.slice(0, 5),
          h1Scroll: h1?.scrollWidth ?? -1,
          h1Client: h1?.clientWidth ?? -1,
        };
      });
      expect(
        metrics.scrollWidth,
        `Startseite läuft bei ${size.width} px über (${metrics.offenders.join(', ')})`
      ).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.h1Client).toBeGreaterThan(0);
      expect(metrics.h1Scroll, `H1 läuft über bei ${size.width} px`).toBeLessThanOrEqual(
        metrics.h1Client
      );
    }
  });

  test('das Hero-Bild ist das LCP-Bild: hohe Priorität, srcset, Seitenverhältnis bleibt', async ({
    page,
  }) => {
    await page.goto('/');
    const hero = page.locator('.hero img').first();
    await expect(hero).toHaveAttribute('fetchpriority', 'high');
    await expect(hero).toHaveAttribute('srcset', /alexdev-hero-960\.webp 960w/);
    await expect(hero).not.toHaveAttribute('loading', 'lazy');
    const sizes = await hero.evaluate((img: HTMLImageElement) => ({
      natural: img.naturalWidth / img.naturalHeight,
      attribute: Number(img.getAttribute('width')) / Number(img.getAttribute('height')),
    }));
    expect(sizes.natural).toBeCloseTo(sizes.attribute, 1);
  });

  test('löst keine Bildtransformation zur Laufzeit aus (D-41)', async ({ page }) => {
    const transforms: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/_image')) transforms.push(request.url());
    });
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState('networkidle');
    expect(transforms).toEqual([]);
  });

  test('axe-Regel nested-interactive meldet auf / keinen Verstoß', async ({ page }) => {
    await page.goto('/');
    await waitForReady(page);
    expect(await axeRuleViolations(page, ['nested-interactive'])).toEqual([]);
  });

  test('bei reduzierter Bewegung läuft keine Einblend-Animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const names = await page.evaluate(() => [
      getComputedStyle(document.querySelector('.hero img')!).animationName,
      getComputedStyle(document.querySelector('h1')!).animationName,
    ]);
    expect(names).toEqual(['none', 'none']);
  });

  test.describe('ohne JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('Werkzeuge, Themen und Blog sind echte Links, das Kontaktformular behält den Honeypot', async ({
      page,
    }) => {
      await page.goto('/');

      for (const [section, min] of [
        ['#werkzeuge', 1],
        ['#themen', 4],
        ['#blog', 5],
      ] as const) {
        const hrefs = await page
          .locator(`${section} li a`)
          .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
        expect(hrefs.length, `${section}: Zeilen`).toBeGreaterThanOrEqual(min);
        for (const href of hrefs) expect(href, section).toMatch(/^\/[^/]/);
      }

      const form = page.locator('#kontakt form');
      await expect(form).toHaveAttribute('action', '/api/contact');
      await expect(form).toHaveAttribute('method', 'post');
      for (const name of ['name', 'email', 'message', 'website']) {
        await expect(form.locator(`[name="${name}"]`)).toHaveCount(1);
      }
    });
  });
});
