/**
 * Reihenfolge der Projekte auf /projekte/ und in der Werkstatt des 3D-Hauses: erst die gesetzte
 * Auswahl, danach alle übrigen nach Datum, neueste zuerst.
 */
const FEATURED: readonly string[] = [
  'fisi-gui',
  'linux-krimi-staffel-2',
  '3d-haus',
  'terminal-missionen',
  'csharp-trainer',
  'ticket-routing',
  'compose-builder',
  'roi-rechner',
  'windows-terminal-missionen',
  'ki-nachrichten-portal',
  'agora',
  'ihk-radar',
  'm2-schnittstelle',
];

interface ProjectLike {
  id: string;
  data: { publishedAt?: Date };
}

export function sortProjects<T extends ProjectLike>(projects: readonly T[]): T[] {
  return [...projects].sort((a, b) => {
    const indexA = FEATURED.indexOf(a.id);
    const indexB = FEATURED.indexOf(b.id);
    if (indexA !== -1 || indexB !== -1) {
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    }
    return (b.data.publishedAt?.getTime() ?? 0) - (a.data.publishedAt?.getTime() ?? 0);
  });
}
