/**
 * Auswahl, Reihenfolge und Datumsangabe der Blog-Zeilen auf der Startseite.
 *
 * Reine Funktionen ohne DOM: Sie bekommen die bereits veröffentlichten Einträge der Collection
 * `blog` und liefern die Zeilen, die `Blog.astro` rendert.
 */
import { getReadingTime } from '../../utils/readingTime';

/** Form der Einträge aus `getCollection('blog')`, soweit das Logbuch sie braucht. */
export interface PostEntryLike {
  id: string;
  body?: string;
  data: {
    title: string;
    summary: string;
    publishedAt?: Date;
    tags?: string[];
    readingTime?: string;
  };
}

export interface NoteRow {
  slug: string;
  href: string;
  /** `TT.MM.JJ`, in UTC gebildet; fehlt, wenn der Beitrag kein Datum hat. */
  date?: string;
  /** `JJJJ-MM-TT` für das `datetime`-Attribut. */
  isoDate?: string;
  /** „7. Dezember 2026“; das Jahr steht nur beim ersten Beitrag und bei abweichendem Jahr. */
  dateLabel?: string;
  title: string;
  summary: string;
  /** Kann leer sein; dann entfällt der Tag samt Trenner in der Meta-Zeile. */
  tags: string[];
  firstTag?: string;
  readingTime: string;
}

const DATE_FORMAT = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  timeZone: 'UTC',
});

const DAY_MONTH_YEAR = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const DAY_MONTH = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

function compareEntries(a: PostEntryLike, b: PostEntryLike): number {
  // Fehlendes Datum zuletzt: -Infinity sortiert hinter jedem echten Datum.
  const dateA = a.data.publishedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const dateB = b.data.publishedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  if (dateA !== dateB) return dateA > dateB ? -1 : 1;

  // Gleichstand: nach Slug, damit die Reihenfolge bei jedem Aufruf gleich ist.
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/**
 * Wählt höchstens `limit` Beiträge: nach Datum absteigend, bei gleichem Datum nach Slug
 * aufsteigend. Die Einträge sind bereits als veröffentlicht gefiltert.
 *
 * Die Lesezeit ist der Wert aus dem Frontmatter, sonst das Ergebnis von `readingTimeOf` für den
 * Beitragstext.
 */
export function selectPosts(
  entries: readonly PostEntryLike[],
  limit = 8,
  readingTimeOf: (text: string) => string = getReadingTime
): NoteRow[] {
  const selected = [...entries].sort(compareEntries).slice(0, Math.max(0, limit));
  // Das Jahr des neuesten Beitrags gilt als „laufendes“ Jahr der Liste.
  const leadYear = selected[0]?.data.publishedAt?.getUTCFullYear();
  return selected.map((entry, index) => {
    const publishedAt = entry.data.publishedAt;
    const showYear = index === 0 || publishedAt?.getUTCFullYear() !== leadYear;
    const tags = entry.data.tags ? [...entry.data.tags] : [];
    return {
      slug: entry.id,
      href: `/blog/${entry.id}/`,
      date: publishedAt ? DATE_FORMAT.format(publishedAt) : undefined,
      isoDate: publishedAt ? publishedAt.toISOString().slice(0, 10) : undefined,
      dateLabel: publishedAt
        ? (showYear ? DAY_MONTH_YEAR : DAY_MONTH).format(publishedAt)
        : undefined,
      title: entry.data.title,
      summary: entry.data.summary,
      tags,
      firstTag: tags[0],
      readingTime: entry.data.readingTime || readingTimeOf(entry.body ?? ''),
    };
  });
}
