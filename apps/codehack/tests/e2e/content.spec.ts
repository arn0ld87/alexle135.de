// Runs every solution and every wrong answer through the real C# runner in the browser.
import { expect, test } from '@playwright/test';
import { loadContent } from '../../src/content/load.ts';
import { isPassed } from '../../src/rules/verdict.ts';
import type { CheckResult } from '../../src/runner/client.ts';

const { sources } = loadContent();

for (const track of new Set(sources.map(({ task }) => task.track)))
test(`solutions pass and wrong answers fail: ${track}`, async ({ page }) => {
  await page.goto('/prototype.html');
  await expect(page.locator('#status')).toContainText('Bereit');
  for (const { task, solution, wrong } of sources.filter((source) => source.task.track === track)) {
    const kinds = task.requiredSyntax.map(({ kind }) => kind);
    const check = (code: string): Promise<CheckResult> =>
      page.evaluate(([c, t, k]) => window.runner.check(c, t, k), [code, task.tests, kinds] as const);

    const right = await check(solution);
    expect.soft(isPassed(task, right), `${task.id}: solution.cs\n${JSON.stringify(right, null, 1)}`).toBe(true);
    for (const { file, code } of wrong) {
      const result = await check(code);
      expect.soft(result.compile.ok, `${task.id}: ${file} must compile`).toBe(true);
      expect.soft(isPassed(task, result), `${task.id}: ${file} must fail`).toBe(false);
    }
    const start = await check(task.startCode);
    expect.soft(isPassed(task, start), `${task.id}: start.cs must not pass`).toBe(false);
  }
});
