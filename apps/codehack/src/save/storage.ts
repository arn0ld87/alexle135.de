import { currentVersion, newExtras, newSave, saveSchema, type Save } from './schema.ts';

const key = 'codehack.save';
const brokenKey = 'codehack.save.broken';

/** Lifts a save from version n to n + 1. Add an entry whenever the schema changes. */
const migrations: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  1: (old) => ({ ...old, ...newExtras(), schemaVersion: 2 }),
};

export type ParseResult = { ok: true; save: Save } | { ok: false; reason: 'newer' | 'invalid' };

export function parseSave(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (typeof data !== 'object' || data === null) return { ok: false, reason: 'invalid' };
  let raw = data as Record<string, unknown>;
  if (typeof raw['schemaVersion'] !== 'number') return { ok: false, reason: 'invalid' };
  if (raw['schemaVersion'] > currentVersion) return { ok: false, reason: 'newer' };
  while ((raw['schemaVersion'] as number) < currentVersion) {
    const migrate = migrations[raw['schemaVersion'] as number];
    if (!migrate) return { ok: false, reason: 'invalid' };
    raw = migrate(raw);
  }
  const result = saveSchema.safeParse(raw);
  return result.success ? { ok: true, save: result.data } : { ok: false, reason: 'invalid' };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** An unreadable save is kept under a second key, never thrown away. */
export function readSave(store: Store): { save: Save; problem: 'broken' | 'unavailable' | null } {
  try {
    const json = store.getItem(key);
    if (json === null) return { save: newSave(), problem: null };
    const result = parseSave(json);
    if (result.ok) return { save: result.save, problem: null };
    store.setItem(brokenKey, json);
    return { save: newSave(), problem: 'broken' };
  } catch {
    return { save: newSave(), problem: 'unavailable' };
  }
}

export function writeSave(store: Store, save: Save): boolean {
  try {
    store.setItem(key, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
