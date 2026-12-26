import type { TestCase } from '../runner/protocol.ts';

export interface TaskTest extends TestCase {
  /** Short name of the test, shown to the player. */
  name: string;
  /** Hidden tests show their name and note, but never their values. */
  hidden: boolean;
  /** Shown when the test fails: what the player may have overlooked. */
  note?: string | undefined;
}

export interface Task {
  /** Stable key in the save file. */
  id: string;
  /** Number in the curriculum, null for bosses. */
  number: number | null;
  /** "daily" for daily tasks. */
  track: string;
  /** Only for daily tasks: id of the track that teaches what is needed. */
  needs: string | null;
  title: string;
  goal: string;
  xp: number;
  lesson: { analogy: string; term: string; explanation: string; example: string } | null;
  mission: string;
  hints: string[];
  requiredSyntax: { kind: string; message: string }[];
  tests: TaskTest[];
  startCode: string;
  boss: { name: string; seconds: number; intro: string; victory: string } | null;
}

export interface Track {
  id: string;
  number: number;
  title: string;
  summary: string;
  tasks: Task[];
}
