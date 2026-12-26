// Reads and validates content/. Runs in Node, at build time and in tests.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { taskSchema, tracksSchema } from './schema.ts';
import type { Task, Track } from './types.ts';

export interface TaskSource {
  task: Task;
  solution: string;
  wrong: { file: string; code: string }[];
}

const folders = (path: string): string[] =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
    : [];

function parseFile<T>(schema: z.ZodType<T>, file: string): T {
  const result = schema.safeParse(parse(readFileSync(file, 'utf8')));
  if (!result.success) throw new Error(`${file}:\n${z.prettifyError(result.error)}`);
  return result.data;
}

/** Folder names look like "03-rechnen-mit-ports". The part after the first dash is the id. */
const idOf = (folder: string): string => folder.slice(folder.indexOf('-') + 1);

function loadTask(folder: string, id: string, track: string): TaskSource {
  const read = (name: string): string => readFileSync(join(folder, name), 'utf8');
  const wrong = readdirSync(folder).filter((name) => /^wrong-.*\.cs$/.test(name)).sort();
  if (wrong.length === 0) throw new Error(`${folder}: needs at least one wrong-*.cs`);
  const task: Task = { ...parseFile(taskSchema, join(folder, 'task.yaml')), id, track, startCode: read('start.cs') } as Task;
  return { task, solution: read('solution.cs'), wrong: wrong.map((file) => ({ file, code: read(file) })) };
}

export function loadContent(root = 'content'): { tracks: Track[]; dailies: Task[]; sources: TaskSource[] } {
  const sources: TaskSource[] = [];
  const tracks = parseFile(tracksSchema, join(root, 'tracks.yaml')).map((track): Track => {
    const base = join(root, `${track.number}-${track.id}`);
    const own = folders(base).map((folder) => loadTask(join(base, folder), idOf(folder), track.id));
    sources.push(...own);
    return { ...track, tasks: own.map(({ task }) => task) };
  });
  const daily = folders(join(root, 'daily')).map((folder) => loadTask(join(root, 'daily', folder), idOf(folder), 'daily'));
  for (const { task } of daily)
    if (!tracks.some((track) => track.id === task.needs)) throw new Error(`daily task "${task.id}" needs an existing track in "needs"`);
  sources.push(...daily);
  const seen = new Set<string | number>();
  for (const { task } of sources)
    for (const key of [task.id, task.number])
      if (key !== null) {
        if (seen.has(key)) throw new Error(`"${key}" is used twice`);
        seen.add(key);
      }
  return { tracks, dailies: daily.map(({ task }) => task), sources };
}
