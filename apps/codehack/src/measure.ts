import { measureDevice } from './device-speed.ts';
import { CSharpRunner } from './runner/client.ts';
import type { StartTimings, TestCase } from './runner/protocol.ts';

const median = (values: number[]): number => Math.round([...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!);

async function time(action: () => Promise<unknown>): Promise<number> {
  const began = performance.now();
  await action();
  return performance.now() - began;
}

/** Checks code and fails loudly, so a wrong result never counts as a fast one. */
async function mustPass(runner: CSharpRunner, code: string, tests: TestCase[]): Promise<void> {
  const result = await runner.check(code, tests);
  if (result.tests.length !== tests.length || !result.tests.every((t) => t.passed))
    throw new Error(`Measured program failed: ${JSON.stringify(result)}`);
}

const small = (n: number): string => `int a = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(a + ${n} - ${n});`;
const smallTests: TestCase[] = ['1', '2', '3', '40', '500'].map((v) => ({ stdin: v, expected: v }));

const large = (n: number): string => `
var log = new List<Entry> { new("web", 3), new("db", 5), new("web", ${n}) };
foreach (var g in log.GroupBy(e => e.Host).OrderBy(g => g.Key))
    Console.WriteLine($"{g.Key}: {g.Sum(e => e.Errors)}");
record Entry(string Host, int Errors);`;

const loop = `long sum = 0;\nfor (int i = 0; i < 20_000_000; i++) sum += i % 7;\nConsole.WriteLine(sum);`;

export interface BuildReport {
  firstStart: StartTimings;
  cachedStart: StartTimings;
  smallCheckMs: number;
  largeCheckMs: number;
  loop20MillionMs: number;
  endlessLoopStoppedMs: number;
  checkAfterStopMs: number;
  longestFrameGapMs: number;
}

export async function measureBuild(frameworkPath: string, onStep: (text: string) => void): Promise<BuildReport> {
  onStep('Start …');
  const first = new CSharpRunner({ frameworkPath });
  const firstStart = await first.ready;
  first.dispose();
  const runner = new CSharpRunner({ frameworkPath });
  try {
    const cachedStart = await runner.ready;

    onStep('Kompilieren und Prüfen …');
    const smallChecks: number[] = [];
    const largeChecks: number[] = [];
    for (let i = 1; i < 8; i++) {
      smallChecks.push(await time(() => mustPass(runner, small(i), smallTests)));
      largeChecks.push(await time(() => mustPass(runner, large(i), [{ expected: `db: 5\nweb: ${3 + i}` }])));
    }

    onStep('Rechenleistung …');
    const loopMs = await time(() => mustPass(runner, loop, [{ expected: '59999997' }]));

    onStep('Endlosschleife …');
    let longestFrameGap = 0;
    let last = performance.now();
    let watching = true;
    const watch = (now: number): void => {
      longestFrameGap = Math.max(longestFrameGap, now - last);
      last = now;
      if (watching) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    const stopMs = await time(async () => {
      const result = await runner.check('while (true) { }', [{ expected: '' }]);
      const test = result.tests[0];
      if (!test || !('error' in test) || test.error !== 'TimeLimit') throw new Error('The guard did not stop the loop');
    });
    watching = false;
    const checkAfterStop = await time(() => mustPass(runner, small(1), smallTests));

    return {
      firstStart,
      cachedStart,
      smallCheckMs: median(smallChecks),
      largeCheckMs: median(largeChecks),
      loop20MillionMs: Math.round(loopMs),
      endlessLoopStoppedMs: Math.round(stopMs),
      checkAfterStopMs: Math.round(checkAfterStop),
      longestFrameGapMs: Math.round(longestFrameGap),
    };
  } finally {
    runner.dispose();
  }
}

export async function measureAll(onStep: (text: string) => void) {
  const builds: Record<string, BuildReport | { failed: string }> = {};
  onStep('Messe das Gerät …');
  const device = await measureDevice();
  const hasAot = (await fetch('/_framework-aot/dotnet.js', { method: 'HEAD' })).ok;
  for (const [name, path] of [['interpreter', '/_framework'], ['aot', '/_framework-aot']] as const) {
    if (name === 'aot' && !hasAot) continue;
    builds[name] = await measureBuild(path, (step) => onStep(`${name}: ${step}`)).catch((error: unknown) => ({
      failed: String(error),
    }));
  }
  return { userAgent: navigator.userAgent, device, builds };
}
