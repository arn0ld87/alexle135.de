import { describe, expect, test } from 'vitest';
import type { Task, Track } from '../../src/content/types.ts';
import { achievements } from '../../src/rules/achievements.ts';
import { dailyTask, openDaily } from '../../src/rules/daily.ts';
import { explainDiagnostic, explainFailure } from '../../src/rules/explain.ts';
import { levelFor, levels } from '../../src/rules/levels.ts';
import { grantAchievements, openHint, progressOf, recordAttempt, solve } from '../../src/rules/progress.ts';
import { buy, inUse, items, owns, use } from '../../src/rules/shop.ts';
import { dayOf, extendStreak, streakMultiplier, streakOn, type Streak } from '../../src/rules/streak.ts';
import { isTaskOpen, isTrackOpen, nextTask } from '../../src/rules/unlock.ts';
import { describeMismatch, isPassed } from '../../src/rules/verdict.ts';
import { newSave, type Save } from '../../src/save/schema.ts';
import { parseSave, readSave, writeSave } from '../../src/save/storage.ts';

const makeTask = (id: string, track: string, boss = false): Task => ({
  id, track, needs: null, number: null, title: id, goal: '', xp: 100, lesson: null, mission: '', hints: boss ? [] : ['a', 'b', 'c'],
  requiredSyntax: [], tests: [], startCode: '', boss: boss ? { name: id, seconds: 60, intro: '', victory: '' } : null,
});
const makeTrack = (number: number, id: string): Track => ({
  id, number, title: id, summary: '', tasks: [makeTask(`${id}-1`, id), makeTask(`${id}-2`, id), makeTask(`${id}-boss`, id, true)],
});
const tracks = [makeTrack(1, 'bootcamp'), makeTrack(2, 'decisions'), makeTrack(3, 'loops')];
const [one, two, boss] = tracks[0]!.tasks as [Task, Task, Task];
const solveNow = (save: Save, task: Task, day = '2026-12-26') => solve(recordAttempt(save, task.id), task, tracks, day);

describe('levels', () => {
  test('12 levels in rising order, from Script Kiddie to Digital Phantom', () => {
    expect(levels).toHaveLength(12);
    expect(levels[0]!.title).toBe('Script Kiddie');
    expect(levels[11]!.title).toBe('Digital Phantom');
    expect(levels.map((level) => level.fromXp)).toEqual(levels.map((level) => level.fromXp).toSorted((a, b) => a - b));
  });
  test('changes exactly at the threshold', () => {
    expect(levelFor(99).level.number).toBe(1);
    expect(levelFor(100).level.number).toBe(2);
    expect(levelFor(175).progress).toBe(0.5);
    expect(levelFor(1e6)).toMatchObject({ level: { number: 12 }, next: null, progress: 1 });
  });
});

describe('streak', () => {
  const run = (days: string[]): Streak => days.reduce(extendStreak, { step: 0, lastDay: null } as Streak);
  const days = (count: number) => Array.from({ length: count }, (_, i) => dayOf(new Date(2026, 9, 20 + i)));
  test('grows by 0.25 a day and stops at x3 on day 9, across the clock change', () => {
    expect([1, 2, 3, 9, 12].map((count) => streakMultiplier(run(days(count))))).toEqual([1, 1.25, 1.5, 3, 3]);
  });
  test('the same day counts once', () => expect(run(['2026-12-01', '2026-12-01']).step).toBe(0));
  test('each missed day costs one step, never all', () => {
    const streak = { step: 5, lastDay: '2026-12-10' };
    expect(streakOn(streak, '2026-12-11').step).toBe(5);
    expect(streakOn(streak, '2026-12-12').step).toBe(4);
    expect(extendStreak(streak, '2026-12-13').step).toBe(3);
    expect(extendStreak(streak, '2027-02-01').step).toBe(0);
  });
  test('a clock set back changes nothing', () =>
    expect(extendStreak({ step: 2, lastDay: '2026-12-10' }, '2026-12-01')).toEqual({ step: 2, lastDay: '2026-12-10' }));
});

describe('rewards', () => {
  test('without hints x1.5 and first try x1.3', () => expect(solveNow(newSave(), one).reward).toMatchObject({ xp: 195, bytes: 50 }));
  test('a hint costs only the hint bonus', () => expect(solveNow(openHint(newSave(), one), one).reward.xp).toBe(130));
  test('a second attempt costs only the first-try bonus', () =>
    expect(solveNow(recordAttempt(newSave(), one.id), one).reward.xp).toBe(150));
  test('the streak multiplies', () => {
    const save = { ...newSave(), streak: { step: 7, lastDay: '2026-12-25' } };
    expect(solveNow(save, one).reward).toMatchObject({ streak: 3, xp: 585 });
  });
  test('a boss gives no bonus for missing hints', () => expect(solveNow(newSave(), boss).reward.xp).toBe(130));
  test('practice pays nothing and changes no counters', () => {
    const { save } = solveNow(newSave(), one);
    const again = solveNow(openHint(save, one), one);
    expect(again.reward).toMatchObject({ xp: 0, bytes: 0, counted: false });
    expect(again.save).toEqual(save);
  });
  test('reports a level up', () => expect(solveNow(newSave(), one).reward.levelUp?.number).toBe(2));
  test('never opens more hints than exist', () => {
    const save = [1, 2, 3, 4, 5].reduce((current) => openHint(current, one), newSave());
    expect(progressOf(save, one.id).hints).toBe(3);
  });
});

describe('unlocking', () => {
  test('a boss waits for its tasks and opens the next track', () => {
    let save: Save = { ...newSave(), startTrack: 1 };
    expect(isTaskOpen(save, tracks, one)).toBe(true);
    expect(isTaskOpen(save, tracks, boss)).toBe(false);
    save = solveNow(solveNow(save, one).save, two).save;
    expect(nextTask(save, tracks)).toBe(boss);
    expect(isTrackOpen(save, tracks, tracks[1]!)).toBe(false);
    save = solveNow(save, boss).save;
    expect(isTrackOpen(save, tracks, tracks[1]!)).toBe(true);
    expect(isTrackOpen(save, tracks, tracks[2]!)).toBe(false);
    expect(nextTask(save, tracks)?.id).toBe('decisions-1');
  });
  test('skipping opens everything up to the chosen track', () => {
    const save = { ...newSave(), startTrack: 2 };
    expect(isTaskOpen(save, tracks, boss)).toBe(true);
    expect(isTaskOpen(save, tracks, tracks[1]!.tasks[2]!)).toBe(false);
    expect(nextTask(save, tracks)?.id).toBe('decisions-1');
    // Track 2 is still empty: the boss is next, and after that nothing sends the player back to skipped tasks.
    const unfinished = [tracks[0]!, { ...tracks[1]!, tasks: [] }];
    expect(nextTask(save, unfinished)).toBe(boss);
    expect(nextTask(solveNow(save, boss).save, unfinished)).toBeNull();
  });
});

describe('achievements', () => {
  test('ids are unique', () => expect(new Set(achievements.map((a) => a.id)).size).toBe(achievements.length));
  test('come once', () => {
    const first = solveNow(newSave(), one);
    expect(first.reward.achievements.map((a) => a.id)).toEqual(['first-signal']);
    expect(solveNow(first.save, two).reward.achievements.map((a) => a.id)).toEqual(['bootcamp']);
  });
  test('some need an event', () => {
    expect(grantAchievements(newSave(), tracks, '2026-12-26').earned).toEqual([]);
    expect(grantAchievements(newSave(), tracks, '2026-12-26', 'emergency-stop').earned).toHaveLength(1);
  });
});

describe('verdict', () => {
  const compile = { ok: true, diagnostics: [], missingSyntax: [] };
  const passed = { passed: true, output: '', error: null, errorMessage: null, errorLine: null };
  const task = { tests: [1, 2] as never };
  test('needs every test', () => {
    expect(isPassed(task, { compile, tests: [passed, passed] })).toBe(true);
    expect(isPassed(task, { compile, tests: [passed] })).toBe(false);
    expect(isPassed(task, { compile: { ...compile, missingSyntax: ['X'] }, tests: [passed, passed] })).toBe(false);
  });
  test.each([
    ['Hallo', '', 'nichts ausgegeben'],
    ['Hallo', 'hallo', 'Groß- und Kleinschreibung'],
    ['a b', 'ab', 'Leerzeichen'],
    ['Hallo!', 'Hallo', 'Satzzeichen'],
    ['a\nb', 'a', 'Zeile 2 fehlt'],
    ['a\nb', 'a\nc', 'Zeile 2 weicht ab'],
    ['a', 'a\nb', 'eine Zeile zu viel'],
    ['12.5', '12', 'weicht ab'],
  ])('%j against %j', (expected, actual, text) => expect(describeMismatch(expected, actual)).toContain(text));
});

describe('explanations', () => {
  const at = { line: 1, column: 1, endLine: 1, endColumn: 2 };
  test.each([
    ['CS1002', '; expected', '', 'Semikolon'],
    ['CS0103', "The name 'console' does not exist in the current context", '', '`Console` statt `console`'],
    ['CS0103', "The name 'Zimmer' does not exist in the current context", 'int zimmer = 1;', '`zimmer` statt `Zimmer`'],
    ['CS0117', "'Console' does not contain a definition for 'Writeline'", '', '`WriteLine` statt `Writeline`'],
    ['CS0029', "Cannot implicitly convert type 'string' to 'int'", '', '`int.Parse(…)`'],
    ['CS1503', "Argument 1: cannot convert from 'string' to 'int'", '', '`int.Parse(…)`'],
    ['CS1003', "Syntax error, ',' expected", 'int a = 1', 'Semikolon'],
    ['CS1002', '; expected', ');', '`)` zu viel'],
    ['CS0103', "The name 'Consol' does not exist in the current context", '', 'Meinst Du `Console`'],
    ['CS0103', "The name 'WriteLine' does not exist in the current context", '', 'fehlt `Console.`'],
    ['CS9999', 'something rare', '', 'noch keine Erklärung'],
  ])('%s %s', (id, message, code, text) => {
    const column = id === 'CS1003' ? code.length + 1 : 1;
    expect(explainDiagnostic({ id, message, ...at, column }, code)).toContain(text);
  });
  test('names the variable a test looks for', () =>
    expect(explainFailure({ error: 'GivenMissing', errorMessage: 'name' })).toContain('`name`'));
});

describe('save file', () => {
  const store = (initial: Record<string, string> = {}) => {
    const data = new Map(Object.entries(initial));
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };
  test('survives writing and reading', () => {
    const { save } = solveNow(newSave(), one);
    const place = store();
    expect(writeSave(place, save)).toBe(true);
    expect(readSave(place)).toEqual({ save, problem: null });
  });
  test('rejects broken, manipulated and newer files', () => {
    expect(parseSave('nope')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseSave('null')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseSave(JSON.stringify({ ...newSave(), xp: -5 }))).toEqual({ ok: false, reason: 'invalid' });
    expect(parseSave(JSON.stringify({ ...newSave(), schemaVersion: 99 }))).toEqual({ ok: false, reason: 'newer' });
  });
  test('keeps a copy of an unreadable save', () => {
    const place = store({ 'codehack.save': '{broken' });
    expect(readSave(place)).toEqual({ save: newSave(), problem: 'broken' });
    expect(place.data.get('codehack.save.broken')).toBe('{broken');
  });
  test('works without storage', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readSave(blocked).problem).toBe('unavailable');
    expect(writeSave(blocked, newSave())).toBe(false);
  });
});

describe('daily task', () => {
  const pool = ['a', 'b', 'c'].map((id): Task => ({ ...makeTask(id, 'daily'), needs: 'bootcamp' }));
  test('is the same all day, changes every day, and comes back', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map((day) => dailyTask(pool, day).id);
    expect(new Set(days.slice(0, 3)).size).toBe(3);
    expect(days[3]).toBe(days[0]);
  });
  test('pays double bytes once a day and starts fresh when it comes back', () => {
    const task = pool[0]!;
    let save = solveNow(openDaily(newSave(), task, '2026-12-26'), task).save;
    expect(save).toMatchObject({ bytes: 100, daily: { solved: 1 } });
    save = openDaily(save, task, '2026-12-26');
    expect(solveNow(save, task).reward.counted).toBe(false);
    save = openDaily(save, task, '2026-12-29');
    expect(progressOf(save, task.id)).toMatchObject({ solvedOn: null, attempts: 0 });
    expect(solveNow(save, task, '2026-12-29').save).toMatchObject({ bytes: 200, daily: { day: '2026-12-29', solved: 2 } });
  });
  test('a clock set back gives no second reward', () => {
    const save = openDaily(newSave(), pool[0]!, '2026-12-26');
    expect(openDaily(save, pool[0]!, '2026-12-20')).toBe(save);
  });
});

describe('shop', () => {
  const amber = items.find((item) => item.id === 'amber')!;
  const rich: Save = { ...newSave(), bytes: 500 };
  test('buying costs bytes once and puts the item to use', () => {
    const save = buy(rich, amber);
    expect(save).toMatchObject({ bytes: 500 - amber.price, shop: { owned: ['amber'], editor: 'amber' } });
    expect(buy(save, amber)).toBe(save);
  });
  test('nothing happens without enough bytes or for items not owned', () => {
    const poor = { ...rich, bytes: amber.price - 1 };
    expect(buy(poor, amber)).toBe(poor);
    expect(use(poor, amber)).toBe(poor);
  });
  test('every slot has exactly one free item, which is the fallback', () => {
    for (const slot of ['editor', 'cursor', 'sound'] as const) {
      const free = items.filter((item) => item.slot === slot && item.price === 0);
      expect(free).toHaveLength(1);
      const odd = { ...rich, shop: { ...rich.shop, [slot]: 'gone' } };
      expect(inUse(odd, slot)).toBe(free[0]);
      expect(owns(odd, free[0]!)).toBe(true);
    }
  });
});

test('a save from version 1 keeps everything', () => {
  const { daily: _daily, shop: _shop, ...old } = { ...solveNow(newSave(), one).save, startTrack: 2, schemaVersion: 1 };
  const result = parseSave(JSON.stringify(old));
  expect(result).toMatchObject({ ok: true, save: { ...old, schemaVersion: 2, daily: { day: null, solved: 0 }, shop: { owned: [] } } });
});
