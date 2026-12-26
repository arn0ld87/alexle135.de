import type { Task } from '../content/types.ts';
import type { Save } from '../save/schema.ts';
import type { Day } from './streak.ts';

/** The same task for everyone on the same calendar day, without a server. */
export function dailyTask(dailies: readonly Task[], day: Day): Task {
  const number = Math.round(Date.parse(day) / 86_400_000);
  return dailies[number % dailies.length]!;
}

/** Daily tasks come back after a while. On a new day the task starts fresh, with a new reward. */
export function openDaily(save: Save, task: Task, day: Day): Save {
  // Days that lie in the past come from a clock that was set back.
  if (save.daily.day !== null && day <= save.daily.day) return save;
  const { [task.id]: _old, ...tasks } = save.tasks;
  return { ...save, tasks, daily: { ...save.daily, day } };
}
