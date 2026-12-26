import type { Track } from '../content/types.ts';
import type { Save } from '../save/schema.ts';
import { isSolved } from './unlock.ts';

export interface Achievement {
  id: string;
  title: string;
  text: string;
  /** True once the save meets the condition. Null: awarded by an event instead. */
  earned: ((save: Save, tracks: readonly Track[]) => boolean) | null;
}

const solved = (save: Save) => Object.values(save.tasks).filter((task) => task.solvedOn !== null);

export const achievements: readonly Achievement[] = [
  { id: 'first-signal', title: 'Es lebt', text: 'Die erste Aufgabe gelöst.', earned: (save) => solved(save).length > 0 },
  {
    id: 'no-net',
    title: 'Ohne Netz',
    text: 'Drei Aufgaben beim ersten Versuch und ohne Tipp gelöst.',
    earned: (save, tracks) =>
      tracks.flatMap((track) => track.tasks).filter((task) => {
        const progress = save.tasks[task.id];
        return !task.boss && progress?.solvedOn && progress.attempts === 1 && progress.hints === 0;
      }).length >= 3,
  },
  {
    id: 'stubborn',
    title: 'Dickkopf',
    text: 'Eine Aufgabe nach fünf oder mehr Versuchen gelöst.',
    earned: (save) => solved(save).some((task) => task.attempts >= 5),
  },
  { id: 'emergency-stop', title: 'Not-Aus', text: 'Ein Programm gestartet, das nie von selbst aufgehört hätte.', earned: null },
  {
    id: 'bootcamp',
    title: 'Grundausbildung',
    text: 'Alle Aufgaben im Bootcamp gelöst.',
    earned: (save, tracks) => {
      const tasks = tracks.find((track) => track.id === 'bootcamp')?.tasks.filter((task) => !task.boss) ?? [];
      return tasks.length > 0 && tasks.every((task) => isSolved(save, task));
    },
  },
  {
    id: 'first-boss',
    title: 'Tür auf',
    text: 'Den ersten Boss besiegt.',
    earned: (save, tracks) => tracks.some((track) => track.tasks.some((task) => task.boss && isSolved(save, task))),
  },
  {
    id: 'all-bosses',
    title: 'Alle Türen offen',
    text: 'Alle acht Bosse besiegt.',
    earned: (save, tracks) => {
      const bosses = tracks.flatMap((track) => track.tasks).filter((task) => task.boss);
      return bosses.length > 1 && bosses.every((boss) => isSolved(save, boss));
    },
  },
  {
    id: 'finale',
    title: 'Fall abgeschlossen',
    text: 'Das Abschlussprojekt gelöst, die letzte Aufgabe im Spiel.',
    earned: (save, tracks) => tracks.some((track) => track.tasks.some((task) => task.number === 45 && isSolved(save, task))),
  },
  { id: 'regular', title: 'Stammgast', text: 'Sieben Tagesaufgaben gelöst.', earned: (save) => save.daily.solved >= 7 },
  { id: 'three-days', title: 'Drangeblieben', text: 'An drei Tagen in Folge etwas gelöst.', earned: (save) => save.streak.step >= 2 },
];
