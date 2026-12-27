import { expect, test, type Page } from '@playwright/test';
import type { CheckResult, CSharpRunner, RunnerOptions } from '../../src/runner/client.ts';
import type { TestCase } from '../../src/runner/protocol.ts';

declare global {
  interface Window {
    runner: CSharpRunner;
  }
}

let page: Page;
const violations: string[] = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });
  await page.goto('/prototype.html');
  await expect(page.locator('#status')).toContainText('Bereit');
});

test.afterAll(() => page.close());

const check = (code: string, tests: TestCase[], syntax: string[] = []): Promise<CheckResult> =>
  page.evaluate(([c, t, s]) => window.runner.check(c, t, s), [code, tests, syntax] as const);

test('runs with the strict CSP', () => expect(violations).toEqual([]));

test('reads input and rejects a typed-in result', async () => {
  const tests = [
    { stdin: 'Mia', expected: 'Hallo Mia!' },
    { stdin: 'Ben', expected: 'Hallo Ben!' },
  ];
  const good = await check('var n = Console.ReadLine();\nConsole.WriteLine($"Hallo {n}!");', tests);
  expect(good.tests.map((t) => t.passed)).toEqual([true, true]);
  const typedIn = await check('Console.WriteLine("Hallo Mia!");', tests);
  expect(typedIn.tests.map((t) => t.passed)).toEqual([true, false]);
});

test('accepts code that only declares types, with exact error positions', async () => {
  const code = 'class Box { public int Size = 3; }';
  expect((await check(code, [{ probe: 'Console.WriteLine(new Box().Size);', expected: '3' }])).tests[0]?.passed).toBe(true);
  expect((await check('// nothing yet', [{ expected: 'x' }])).compile.ok).toBe(true);
  expect((await check('class Box { int a = "x"; }', [])).compile.diagnostics[0]).toMatchObject({ line: 1, column: 21 });
});

test('required syntax can offer a choice', async () => {
  const kinds = ['ForStatement|WhileStatement'];
  expect((await check('while (false) { }', [], kinds)).compile.missingSyntax).toEqual([]);
  expect((await check('int a = 1;', [], kinds)).compile.missingSyntax).toEqual(kinds);
});

test('replaces given values', async () => {
  const tests = [{ given: { a: '4', b: '5' }, expected: '9' }];
  expect((await check('int a = 2;\nint b = 3;\nConsole.WriteLine(a + b);', tests)).tests[0]?.passed).toBe(true);
  expect((await check('int a = 2;\nint b = 3;\nConsole.WriteLine(5);', tests)).tests[0]?.passed).toBe(false);
});

test('calls methods and classes of the player', async () => {
  const code = 'Console.WriteLine(Add(1, 1));\nint Add(int a, int b) => a + b;\nclass Box<T>(T v) { public T Value => v; }';
  const result = await check(code, [{ probe: 'Console.WriteLine(Add(20, 22) + new Box<int>(1).Value);', expected: '43' }]);
  expect(result.tests).toEqual([expect.objectContaining({ passed: true })]);
});

test('starts every test with fresh static fields', async () => {
  const code = 'Counter.N++;\nConsole.WriteLine(Counter.N);\nstatic class Counter { public static int N; }';
  const result = await check(code, [{ expected: '1' }, { expected: '1' }]);
  expect(result.tests.map((t) => t.passed)).toEqual([true, true]);
});

test('reports compiler errors with id, message and line', async () => {
  const result = await check('int a = 1;\nConsole.WriteLine(a)', [{ expected: '1' }]);
  expect(result.compile.diagnostics[0]).toMatchObject({ id: 'CS1002', message: '; expected', line: 2 });
  expect(result.tests).toEqual([]);
});

test('reports missing syntax', async () => {
  const result = await check('Console.WriteLine(1);', [], ['ForStatement', 'InvocationExpression']);
  expect(result.compile.missingSyntax).toEqual(['ForStatement']);
});

test('reports a runtime error with its line', async () => {
  const result = await check('int[] a = [1];\nint i = 3;\nConsole.WriteLine(a[i]);', [{ expected: '1' }]);
  expect(result.tests[0]).toMatchObject({ passed: false, error: 'IndexOutOfRangeException', errorLine: 3 });
});

test('supports LINQ, regex, records and generics', async () => {
  const code = `using System.Text.RegularExpressions;
var hits = Regex.Matches("ERR 12, OK 3, ERR 7", @"ERR (?<n>\\d+)").Select(m => int.Parse(m.Groups["n"].Value)).ToList();
Console.WriteLine(new Report(hits.Count, hits.Max()));
var d = new Dictionary<string, List<int>> { ["a"] = hits };
Console.WriteLine($"{d["a"].Average():F2} {Biggest([3, 9, 4])}");
T Biggest<T>(IEnumerable<T> items) where T : IComparable<T> => items.Aggregate((a, b) => a.CompareTo(b) > 0 ? a : b);
record Report(int Count, int Max);`;
  const result = await check(code, [{ expected: 'Report { Count = 2, Max = 12 }\n9.50 9' }]);
  expect(result.tests).toEqual([expect.objectContaining({ passed: true })]);
});

const hello = async (): Promise<void> => {
  const result = await check('Console.WriteLine("da");', [{ expected: 'da' }]);
  expect(result.tests[0]?.passed).toBe(true);
};

/** Checks code, then a healthy program, on a separate runner with short limits. */
const checkWithLimits = (code: string, limits: RunnerOptions): Promise<[CheckResult, CheckResult]> =>
  page.evaluate(
    async ([c, l]) => {
      const { constructor } = window.runner as unknown as { constructor: typeof CSharpRunner };
      const runner = new constructor(l);
      try {
        const first = await runner.check(c, [{ expected: '' }, { expected: '' }]);
        return [first, await runner.check('Console.WriteLine("da");', [{ expected: 'da' }])];
      } finally {
        runner.dispose();
      }
    },
    [code, limits] as const,
  );

for (const [name, code] of [
  ['while', 'int i = 0;\nwhile (true) { i++; }'],
  ['without a body', 'while (true) ;'],
  ['that catches everything', 'for (;;)\n  try { throw new Exception(); }\n  catch { }'],
] as const)
  test(`stops an endless loop ${name} inside the running worker`, async () => {
    const [stopped, after] = await checkWithLimits(code, { testLimitMs: 500 });
    expect(stopped.tests).toEqual([
      expect.objectContaining({ passed: false, error: 'TimeLimit', errorLine: expect.any(Number) }),
    ]);
    expect(after.tests[0]?.passed).toBe(true);
  });

test('replaces the worker when the guard cannot stop the code', async () => {
  const code =
    'Console.WriteLine(Enumerable.Repeat(1L, int.MaxValue).Select(x => x + 1).Concat(Enumerable.Repeat(1L, int.MaxValue)).Sum());';
  const [stopped, after] = await checkWithLimits(code, { workerLimitMs: 1000 });
  expect(stopped.tests).toEqual([{ passed: false, stopped: 'timeout' }]);
  expect(after.tests[0]?.passed).toBe(true);
});

test('stops endless output', async () => {
  const result = await check('while (true) Console.WriteLine("x");', [{ expected: '' }]);
  expect(result.tests[0]).toMatchObject({ passed: false, error: 'OutputLimit' });
  await hello();
});

test('survives endless recursion', async () => {
  const result = await check('int F(int n) => F(n + 1) + 1;\nConsole.WriteLine(F(0));', [{ expected: '' }]);
  expect(result.tests[0]).toMatchObject({ passed: false, error: 'StackLimit', errorLine: 2 });
  await hello();
});

test('survives a program that eats memory', async () => {
  const result = await check('var l = new List<byte[]>();\nwhile (true) l.Add(new byte[50_000_000]);', [{ expected: '' }]);
  expect(result.tests[0]?.passed).toBe(false);
  await hello();
});
