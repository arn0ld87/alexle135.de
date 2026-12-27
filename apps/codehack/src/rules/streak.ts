/** Local calendar day as YYYY-MM-DD. */
export type Day = string;

export interface Streak {
  /** 0 to 8. Every step adds 0.25 to the multiplier. */
  step: number;
  lastDay: Day | null;
}

const maxStep = 8;

export function dayOf(date: Date): Day {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const daysBetween = (from: Day, to: Day): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** The streak as it stands on a day before anything is solved: each missed day costs one step. */
export function streakOn(streak: Streak, day: Day): Streak {
  if (streak.lastDay === null) return streak;
  const missed = Math.max(0, daysBetween(streak.lastDay, day) - 1);
  return { ...streak, step: Math.max(0, streak.step - missed) };
}

/** Counts a day on which the player solved something. */
export function extendStreak(streak: Streak, day: Day): Streak {
  if (streak.lastDay === null) return { step: 0, lastDay: day };
  const gap = daysBetween(streak.lastDay, day);
  // A clock that was set back must not change anything.
  if (gap <= 0) return streak;
  return { step: gap === 1 ? Math.min(maxStep, streak.step + 1) : streakOn(streak, day).step, lastDay: day };
}

export const streakMultiplier = (streak: Streak): number => 1 + streak.step * 0.25;
