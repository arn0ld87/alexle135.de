import { dailies, tracks } from 'virtual:content';
import type { Task } from '../content/types.ts';
import { dailyTask, openDaily } from '../rules/daily.ts';
import { grantAchievements, keepCode, openHint, recordAttempt, solve, type Reward } from '../rules/progress.ts';
import { inUse } from '../rules/shop.ts';
import { dayOf, streakOn } from '../rules/streak.ts';
import { isSolved } from '../rules/unlock.ts';
import { CSharpRunner } from '../runner/client.ts';
import type { Save } from '../save/schema.ts';
import { readSave, writeSave } from '../save/storage.ts';
import { play } from './sound.ts';

const place = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};
const loaded = readSave(place);
const today = () => dayOf(new Date());

/** Connects the pure rules with storage, sound and the C# runner. */
class Game {
  readonly tracks = tracks;
  readonly tasks = tracks.flatMap((track) => track.tasks);
  // Starts at once in the background, so C# is ready when the player has read the task.
  readonly runner = new CSharpRunner();
  save = $state.raw<Save>(loaded.save);
  problem = $state(loaded.problem);
  csharp = $state<'loading' | 'ready' | 'failed'>('loading');
  /** Achievements that came without a solved task. */
  news = $state('');
  /** Refreshed on every page change, so an open tab gets past midnight. */
  day = $state(today());
  readonly daily = $derived(dailyTask(dailies, this.day));
  readonly dailySolved = $derived(this.save.daily.day === this.day && isSolved(this.save, this.daily));
  readonly streak = $derived(streakOn(this.save.streak, this.day));

  constructor() {
    this.watchRunner();
    window.addEventListener('storage', (event) => {
      // Another tab played on. Its save is newer than ours.
      if (event.key === 'codehack.save') this.save = readSave(place).save;
    });
  }

  watchRunner(): void {
    this.csharp = 'loading';
    this.runner.ready.then(() => (this.csharp = 'ready'), () => (this.csharp = 'failed'));
  }

  set(save: Save): void {
    this.save = save;
    if (!writeSave(place, save)) this.problem = 'unavailable';
  }

  sound(name: Parameters<typeof play>[0], step?: number): void {
    play(name, this.save.settings.sound, step, inUse(this.save, 'sound').id);
  }

  /** Called when a page opens. */
  enter(route: string): void {
    this.day = today();
    if (route !== 'heute' || this.save.startTrack === null) return;
    const save = openDaily(this.save, this.daily, this.day);
    if (save !== this.save) this.set(save);
  }

  changeSettings(change: Partial<Save['settings']>): void {
    this.set({ ...this.save, settings: { ...this.save.settings, ...change } });
  }

  keepCode = (task: Task, code: string | null): void => this.set(keepCode(this.save, task.id, code));
  openHint = (task: Task): void => this.set(openHint(this.save, task));
  attempt = (task: Task): void => this.set(recordAttempt(this.save, task.id));

  solve(task: Task): Reward {
    const { save, reward } = solve(this.save, task, this.tracks, today());
    this.set(save);
    return reward;
  }

  stoppedProgram(): void {
    const { save, earned } = grantAchievements(this.save, this.tracks, today(), 'emergency-stop');
    if (earned.length === 0) return;
    this.set(save);
    this.news = `Erfolg freigeschaltet: ${earned.map((one) => one.title).join(', ')}`;
  }
}

export const game = new Game();

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
