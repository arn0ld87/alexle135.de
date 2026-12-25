/** Inhalte des 3D-Hauses als eine Datei; das 3D lädt sie erst nach dem Klick. */
import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import type { APIRoute } from 'astro';
import { buildContent } from '../../haus/build-content';
import { sortProjects } from '../../lib/projectOrder';

export const prerender = true;

const WIDTH = 640;

export const GET: APIRoute = async () => {
  const entries = sortProjects(await getCollection('projects'));
  const pictures = await Promise.all(
    entries
      .filter(({ data }) => data.heroImage)
      .map(async ({ id, data }) => {
        const source = data.heroImage!;
        const width = Math.min(WIDTH, source.width);
        const { src } = await getImage({ src: source, width, format: 'webp', quality: 72 });
        const height = Math.round((width * source.height) / source.width);
        return [id, { src, width, height }] as const;
      })
  );
  return new Response(JSON.stringify(buildContent(entries, new Map(pictures))), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
