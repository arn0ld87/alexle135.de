export interface Level {
  number: number;
  title: string;
  fromXp: number;
}

export const levels: readonly Level[] = (
  [
    ['Script Kiddie', 0],
    ['Kabelsalat', 100],
    ['Konsolenkind', 250],
    ['Schleifenfan', 500],
    ['Debug-Spürnase', 850],
    ['Patch-Profi', 1300],
    ['Paketpilot', 1900],
    ['Root-Talent', 2650],
    ['Kernel-Kopf', 3550],
    ['Uptime-Legende', 4600],
    ['Zero-Day-Zen', 5900],
    ['Digital Phantom', 7500],
  ] as const
).map(([title, fromXp], index) => ({ number: index + 1, title, fromXp }));

export function levelFor(xp: number): { level: Level; next: Level | null; progress: number } {
  const level = levels.findLast((candidate) => xp >= candidate.fromXp) ?? levels[0]!;
  const next = levels[level.number] ?? null;
  return { level, next, progress: next ? (xp - level.fromXp) / (next.fromXp - level.fromXp) : 1 };
}
