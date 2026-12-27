import { z } from 'zod';

const text = z.string().trim().min(1);

const testSchema = z.strictObject({
  name: text,
  hidden: z.boolean().default(false),
  note: text.optional(),
  expected: text,
  stdin: z.string().optional(),
  given: z.record(z.string(), z.string()).optional(),
  probe: z.string().optional(),
});

export const taskSchema = z
  .strictObject({
    number: z.int().min(1).max(45).nullable(),
    title: text,
    goal: text,
    xp: z.int().min(30).max(200),
    /** Only for daily tasks: id of the track that teaches what is needed. */
    needs: text.nullable().default(null),
    lesson: z.strictObject({ analogy: text, term: text, explanation: text, example: text }).nullable(),
    mission: text,
    hints: z.array(text),
    requiredSyntax: z.array(z.strictObject({ kind: text, message: text })).default([]),
    tests: z.array(testSchema).min(1),
    boss: z.strictObject({ name: text, seconds: z.int().min(60), intro: text, victory: text }).nullable().default(null),
  })
  .superRefine((task, context) => {
    const problem = (message: string): void => context.addIssue({ code: 'custom', message });
    if (!task.tests.some((test) => !test.hidden)) problem('needs a visible test');
    if (!task.tests.some((test) => test.hidden) && task.requiredSyntax.length === 0)
      problem('needs a hidden test or requiredSyntax, otherwise a typed-in result passes');
    for (const test of task.tests) if (test.hidden && !test.note) problem(`hidden test "${test.name}" needs a note`);
    if (task.boss) {
      if (task.hints.length > 0) problem('a boss has no hints');
      if (task.number !== null) problem('a boss has no number');
    } else {
      if (task.hints.length === 0) problem('needs hints');
      if (task.needs === null && !task.lesson) problem('needs a lesson');
      if (task.needs === null && task.number === null) problem('needs a number');
    }
  });

export const tracksSchema = z.array(
  z.strictObject({ id: text, number: z.int().min(1).max(9), title: text, summary: text }),
);
