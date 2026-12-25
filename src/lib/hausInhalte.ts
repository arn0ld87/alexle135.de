/** Collection entries for the 3D house, shared by its pages and `/haus/daten.json`. */
import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { buildArticles } from '../haus/build-content';
import type { HouseArticle, Picture } from '../haus/content';
import { isPublishedBlogPost, sortContentByDate } from '../utils/content';
import { getReadingTime } from '../utils/readingTime';

/** One small WebP per entry that has a picture. */
export async function smallPictures(
  entries: readonly { id: string; data: { heroImage?: ImageMetadata } }[],
  most: number
): Promise<Map<string, Picture>> {
  const made = entries.map(async ({ id, data: { heroImage: source } }) => {
    if (!source) return [];
    const width = Math.min(most, source.width);
    const { src } = await getImage({ src: source, width, format: 'webp', quality: 72 });
    const height = Math.round((width * source.height) / source.width);
    return [[id, { src, width, height }] as const];
  });
  return new Map((await Promise.all(made)).flat());
}

/** Published articles, newest first; `pictures` only where covers are drawn. */
export async function houseArticles(pictures = false): Promise<HouseArticle[]> {
  const posts = (await getCollection('blog')).filter(isPublishedBlogPost).sort(sortContentByDate);
  const entries = posts.map(({ id, data, body }) => ({
    id,
    data,
    readingTime: data.readingTime || getReadingTime(body || ''),
  }));
  const articles = buildArticles(entries);
  if (!pictures) return articles;
  // only books that show their cover need a picture
  const shown = posts.filter((_, i) => articles[i].book?.open);
  return buildArticles(entries, await smallPictures(shown, 400));
}
