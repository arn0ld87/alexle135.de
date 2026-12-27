import type { Task, Track } from '../content/types.ts';
import type { Save, TaskProgress } from '../save/schema.ts';
import { achievements, type Achievement } from './achievements.ts';
import { levelFor, type Level } from './levels.ts';
import { extendStreak, streakMultiplier, type Day } from './streak.ts';

export interface Reward {
  base: number;
  noHints: boolean;
  firstTry: boolean;
  streak: number;
  xp: number;
  bytes: number;
  /** False when the task was solved before: practice, without a reward. */
  counted: boolean;
  levelUp: Level | null;
  achievements: Achievement[];
}

const empty: TaskProgress = { attempts: 0, hints: 0, solvedOn: null, xp: 0, code: null };

export const progressOf = (save: Save, id: string): TaskProgress => save.tasks[id] ?? empty;

const patch = (save: Save, id: string, change: Partial<TaskProgress>): Save => ({
  ...save,
  tasks: { ...save.tasks, [id]: { ...progressOf(save, id), ...change } },
});

export const keepCode = (save: Save, id: string, code: string | null): Save => patch(save, id, { code });

/** Hints opened after solving are free. */
export function openHint(save: Save, task: Task): Save {
  const progress = progressOf(save, task.id);
  if (progress.solvedOn !== null) return save;
  return patch(save, task.id, { hints: Math.min(task.hints.length, progress.hints + 1) });
}

export function recordAttempt(save: Save, id: string): Save {
  const progress = progressOf(save, id);
  return progress.solvedOn === null ? patch(save, id, { attempts: progress.attempts + 1 }) : save;
}

export function grantAchievements(save: Save, tracks: readonly Track[], day: Day, event?: string): { save: Save; earned: Achievement[] } {
  const earned = achievements.filter(
    (one) => !(one.id in save.achievements) && (one.earned ? one.earned(save, tracks) : one.id === event),
  );
  const added = Object.fromEntries(earned.map((one) => [one.id, day]));
  return { save: { ...save, achievements: { ...save.achievements, ...added } }, earned };
}

/** Call after recordAttempt. Bosses have no hints, so they give no bonus for going without. */
export function solve(save: Save, task: Task, tracks: readonly Track[], day: Day): { save: Save; reward: Reward } {
  const progress = progressOf(save, task.id);
  const streak = extendStreak(save.streak, day);
  const counted = progress.solvedOn === null;
  const noHints = !task.boss && progress.hints === 0;
  const firstTry = progress.attempts <= 1;
  const multiplier = streakMultiplier(streak);
  const xp = counted ? Math.round(task.xp * (noHints ? 1.5 : 1) * (firstTry ? 1.3 : 1) * multiplier) : 0;
  const isDaily = task.track === 'daily';
  const bytes = counted ? Math.round(isDaily ? task.xp : task.xp / 2) : 0;
  const before = levelFor(save.xp).level;
  let after: Save = { ...save, streak, xp: save.xp + xp, bytes: save.bytes + bytes };
  if (counted) after = patch(after, task.id, { solvedOn: day, xp });
  if (counted && isDaily) after = { ...after, daily: { ...after.daily, solved: after.daily.solved + 1 } };
  const granted = grantAchievements(after, tracks, day);
  const level = levelFor(after.xp).level;
  return {
    save: granted.save,
    reward: {
      base: task.xp, noHints, firstTry, streak: multiplier, xp, bytes, counted,
      levelUp: level.number > before.number ? level : null,
      achievements: granted.earned,
    },
  };
}
