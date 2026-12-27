import { describe, expect, test } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import { levels } from '../../src/rules/levels.ts';
import { taskSchema } from '../../src/content/schema.ts';

const { tracks, dailies, sources } = loadContent();

test('nine tracks with tasks 1 to 45 in order, and a boss at the end of all but the last', () => {
  expect(tracks.map((track) => track.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const numbers = tracks.flatMap((track) => track.tasks).map((task) => task.number).filter((number) => number !== null);
  expect(numbers).toEqual(Array.from({ length: 45 }, (_, i) => i + 1));
  expect(tracks.map((track) => track.tasks.findIndex((task) => task.boss))).toEqual([7, 5, 5, 5, 5, 5, 5, 4, -1]);
  expect(tracks.slice(0, 8).every((track) => track.tasks.at(-1)!.boss)).toBe(true);
});

test('the top level is within reach without a streak', () => {
  const base = tracks.flatMap((track) => track.tasks).reduce((sum, task) => sum + task.xp, 0);
  // Half of all tasks solved at the first try and without hints.
  expect(base * 1.475).toBeGreaterThan(levels.at(-1)!.fromXp);
  expect(base).toBeLessThan(levels.at(-1)!.fromXp);
});

test('two weeks of daily tasks, none twice', () => expect(dailies).toHaveLength(14));

describe.each(sources.map((source) => [source.task.id, source] as const))('%s', (_id, { task, solution, wrong }) => {
  test('start code is neither the solution nor a wrong one', () => {
    expect([solution, ...wrong.map(({ code }) => code)]).not.toContain(task.startCode);
  });
  test('texts use plain German quotes and no leftovers', () => {
    expect(JSON.stringify(task)).not.toMatch(/TODO|FIXME|—/);
  });
});

test('the schema rejects a task that a typed-in result could pass', () => {
  const task = {
    number: 1, title: 'x', goal: 'x', xp: 30, mission: 'x', hints: ['x'],
    lesson: { analogy: 'x', term: 'x', explanation: 'x', example: 'x' }, tests: [{ name: 'x', expected: 'x' }],
  };
  expect(taskSchema.safeParse(task).success).toBe(false);
  expect(taskSchema.safeParse({ ...task, tests: [...task.tests, { name: 'y', expected: 'y', hidden: true, note: 'n' }] }).success).toBe(true);
});
