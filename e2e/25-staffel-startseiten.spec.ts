import { expect, test } from '@playwright/test';

// Startseiten beider Staffeln aus dem fertigen Build. Wirft das Rendern auf dem Server, antwortet
// er trotzdem mit Status 200 und „Internal server error“: Es zählt der Inhalt, nicht der Status.
const APP = '/projekte/terminal-missionen/app';

for (const { name, pfad, titel, teile } of [
  {
    name: 'Staffel 1',
    pfad: APP,
    titel: /<title>[^<]*Staffel 1/,
    // Wird auf dem Server gerendert: Der Pager steht schon im HTML.
    teile: [
      /component-url="[^"]*MissionTerminal/,
      /data-testid="pager"/,
      /data-testid="pager-text"/,
    ],
  },
  {
    name: 'Staffel 2',
    pfad: `${APP}/staffel-2?episode=0`,
    titel: /<title>[^<]*Staffel 2/,
    // Rendert erst im Browser: Im HTML steht nur die Insel.
    teile: [/component-url="[^"]*Staffel2Seite/, /client="only"/],
  },
]) {
  test(`T25-1 ${name}: Der Server liefert die Seite, keinen Fehlertext`, async ({ request }) => {
    const antwort = await request.get(pfad);
    const html = await antwort.text();
    expect(html).not.toContain('Internal server error');
    expect(html).toMatch(titel);
    for (const teil of teile) expect(html).toMatch(teil);
    expect(html).toContain('</html>');
  });
}

for (const groesse of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`T25-2 Staffel 1 ${groesse.width}x${groesse.height}: Übernahme im Browser ohne Fehler`, async ({
    page,
  }) => {
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    page.on('console', (m) => {
      if (/hydrat|Minified React error/i.test(m.text())) fehler.push(m.text());
    });
    await page.setViewportSize(groesse);
    await page.goto(APP);
    await page.getByTestId('pager').scrollIntoViewIfNeeded();
    // Astro nimmt `ssr` von der Insel, sobald React übernommen hat.
    await expect(
      page.locator('astro-island[component-url*="MissionTerminal"]')
    ).not.toHaveAttribute('ssr', { timeout: 30_000 });
    await page.waitForTimeout(500);
    expect(fehler).toEqual([]);
  });
}
