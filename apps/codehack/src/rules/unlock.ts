import type { Task, Track } from '../content/types.ts';
import type { Save } from '../save/schema.ts';

export const isSolved = (save: Save, task: Task): boolean => (save.tasks[task.id]?.solvedOn ?? null) !== null;

const bossOf = (track: Track): Task | undefined => track.tasks.find((task) => task.boss);

/** Open: at or before the chosen start, or the boss of the track before is beaten. */
export function isTrackOpen(save: Save, tracks: readonly Track[], track: Track): boolean {
  if (track.number <= (save.startTrack ?? 1)) return true;
  const previous = tracks.find((candidate) => candidate.number === track.number - 1);
  const boss = previous && bossOf(previous);
  return boss !== undefined && isSolved(save, boss);
}

/** Tasks open with their track. A boss waits for all its tasks, unless the player skipped the track. */
export function isTaskOpen(save: Save, tracks: readonly Track[], task: Task): boolean {
  const track = tracks.find((candidate) => candidate.id === task.track);
  if (!track || !isTrackOpen(save, tracks, track)) return false;
  if (!task.boss || track.number < (save.startTrack ?? 1)) return true;
  return track.tasks.every((other) => other.boss || isSolved(save, other));
}

/** The first open and unsolved task. In skipped tracks only the boss counts, their tasks are voluntary. */
export function nextTask(save: Save, tracks: readonly Track[]): Task | null {
  const start = save.startTrack ?? 1;
  const open = tracks.flatMap((track) => track.tasks).filter((task) => isTaskOpen(save, tracks, task) && !isSolved(save, task));
  const fromStart = open.find((task) => (tracks.find((track) => track.id === task.track)?.number ?? 0) >= start);
  return fromStart ?? open.find((task) => task.boss) ?? null;
}
