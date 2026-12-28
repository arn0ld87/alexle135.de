import { minutesOf } from '../lib/ogMeta';

const WORDS_PER_MINUTE = 200;

/** Beitrag aus der Blog-Collection, soweit die Lesezeit ihn braucht. */
interface ReadablePost {
  body?: string;
  data: { readingTime?: string };
}

/**
 * Lesezeit in dem einen Format der Website („8 Min. Lesezeit“): die Minuten aus dem Frontmatter,
 * sonst aus der Wortzahl des Textes.
 */
export function getReadingTime(post: ReadablePost): string {
  const words = (post.body ?? '').trim().split(/\s+/).length;
  const minutes = minutesOf(post.data.readingTime) ?? Math.ceil(words / WORDS_PER_MINUTE);
  return `${minutes} Min. Lesezeit`;
}
