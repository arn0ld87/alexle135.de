import { z } from 'zod';

// Zod tries out eval to speed itself up. The CSP forbids that, and a save file is small.
z.config({ jitless: true });

const count = z.int().min(0);
const day = z.iso.date();

const taskProgress = z.object({
  /** Checks that compiled. Typing errors do not cost the first-try bonus. */
  attempts: count,
  hints: count,
  solvedOn: day.nullable(),
  xp: count,
  code: z.string().max(100_000).nullable(),
});

export const saveSchema = z.object({
  schemaVersion: z.literal(2),
  /** Track chosen on the first start. Null until then. */
  startTrack: z.int().min(1).max(9).nullable(),
  xp: count,
  bytes: count,
  streak: z.object({ step: z.int().min(0).max(8), lastDay: day.nullable() }),
  tasks: z.record(z.string(), taskProgress),
  achievements: z.record(z.string(), day),
  /** Day of the daily task last opened, and how many were ever solved. */
  daily: z.object({ day: day.nullable(), solved: count }),
  shop: z.object({ owned: z.array(z.string()), editor: z.string(), cursor: z.string(), sound: z.string() }),
  settings: z.object({ sound: z.boolean(), bossTimer: z.boolean() }),
});

export type Save = z.infer<typeof saveSchema>;
export type TaskProgress = z.infer<typeof taskProgress>;

export const currentVersion = 2;

export const newExtras = (): Pick<Save, 'daily' | 'shop'> => ({
  daily: { day: null, solved: 0 },
  shop: { owned: [], editor: 'ice', cursor: 'bar', sound: 'classic' },
});

export const newSave = (): Save => ({
  schemaVersion: currentVersion,
  startTrack: null,
  xp: 0,
  bytes: 0,
  streak: { step: 0, lastDay: null },
  tasks: {},
  achievements: {},
  ...newExtras(),
  settings: { sound: true, bossTimer: true },
});
