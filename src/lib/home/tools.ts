/**
 * Auswahl der „weiteren Projekte“ auf der Startseite.
 *
 * Reine Funktion ohne DOM: Sie bekommt die Einträge der Collection `projects`
 * (`getCollection('projects')`) und liefert die Zeilen, die `Tools.astro` rendert. Titel,
 * Kurzfassung und Bild stammen aus dem Eintrag; hier steht nur, welche Einträge in welcher
 * Reihenfolge erscheinen.
 */

/** Einträge der Collection `projects`, in der Reihenfolge der Startseite. */
export const TOOL_IDS = [
  'compose-builder',
  'csharp-trainer',
  'windows-terminal-missionen',
  'ticket-routing',
  'agora',
] as const;

/** Form der Bildmetadaten aus `image()` im Schema, soweit die Zeile sie braucht. */
export interface ImageLike {
  src: string;
  width: number;
  height: number;
}

/** Form der Einträge aus `getCollection('projects')`, soweit die Zeilen sie brauchen. */
export interface ToolEntryLike {
  id: string;
  data: {
    title: string;
    summary: string;
    heroImage?: ImageLike;
    heroImageAlt?: string;
  };
}

export interface ToolRow {
  slug: string;
  href: string;
  title: string;
  summary: string;
  image?: ImageLike & { alt: string };
}

/**
 * Liefert die Zeilen zu `ids` in dieser Reihenfolge. Ein Eintrag, den die Collection nicht
 * führt, entfällt ohne Fehler; die Liste wird dann kürzer.
 */
export function selectTools(
  entries: readonly ToolEntryLike[],
  ids: readonly string[] = TOOL_IDS
): ToolRow[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return ids.flatMap((id) => {
    const entry = byId.get(id);
    if (!entry) return [];
    const { heroImage, heroImageAlt } = entry.data;
    return [
      {
        slug: entry.id,
        href: `/projekte/${entry.id}/`,
        title: entry.data.title,
        summary: entry.data.summary,
        image: heroImage
          ? {
              src: heroImage.src,
              width: heroImage.width,
              height: heroImage.height,
              alt: heroImageAlt ?? '',
            }
          : undefined,
      },
    ];
  });
}
