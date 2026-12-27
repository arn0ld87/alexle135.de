import type { Task } from '../content/types.ts';
import type { CheckResult } from '../runner/client.ts';

/** Solved means: it compiles, uses the required syntax, and every single test passed. */
export const isPassed = (task: Pick<Task, 'tests'>, result: CheckResult): boolean =>
  result.compile.ok &&
  result.compile.missingSyntax.length === 0 &&
  result.tests.length === task.tests.length &&
  result.tests.every((test) => test.passed);

const lines = (text: string): string[] =>
  text.replaceAll('\r\n', '\n').split('\n').map((line) => line.trimEnd()).join('\n').replace(/\n+$/, '').split('\n');

const squeeze = (text: string): string => text.replace(/\s+/g, '');

/** One sentence that points at the first difference between two outputs. */
export function describeMismatch(expected: string, actual: string): string {
  const want = lines(expected);
  const got = lines(actual);
  if (actual.trim() === '') return 'Dein Programm hat nichts ausgegeben.';
  const index = want.findIndex((line, i) => line !== got[i]);
  if (index === -1) return `Die Ausgabe hat ${got.length - want.length === 1 ? 'eine Zeile' : `${got.length - want.length} Zeilen`} zu viel.`;
  const where = want.length > 1 ? `In Zeile ${index + 1}` : 'Hier';
  const [a, b] = [want[index]!, got[index]];
  if (b === undefined) return `Zeile ${index + 1} fehlt in Deiner Ausgabe.`;
  if (a.toLowerCase() === b.toLowerCase()) return `${where} stimmt nur die Groß- und Kleinschreibung nicht.`;
  if (squeeze(a) === squeeze(b)) return `${where} stimmen nur die Leerzeichen nicht.`;
  if (a.replace(/[.,!?:;]/g, '') === b.replace(/[.,!?:;]/g, '')) return `${where} stimmen nur die Satzzeichen nicht.`;
  return want.length > 1 ? `Zeile ${index + 1} weicht ab.` : 'Die Ausgabe weicht ab.';
}
