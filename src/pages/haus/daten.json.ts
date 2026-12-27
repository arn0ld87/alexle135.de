/** Inhalte des 3D-Hauses als eine Datei; das 3D lädt sie erst nach dem Klick. */
import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { buildContent } from '../../haus/build-content';
import { houseArticles, smallPictures } from '../../lib/hausInhalte';
import { sortProjects } from '../../lib/projectOrder';

export const prerender = true;

export const GET: APIRoute = async () => {
  const entries = sortProjects(await getCollection('projects'));
  const pictures = await smallPictures(entries, 640);
  return new Response(JSON.stringify(buildContent(entries, pictures, await houseArticles(true))), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
