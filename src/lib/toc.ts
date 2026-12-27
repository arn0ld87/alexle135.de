import type { MarkdownHeading } from 'astro';

/** Unter vier Abschnitten lohnt sich kein Inhaltsverzeichnis. */
export const TOC_MIN_HEADINGS = 4;

/** H2-Überschriften für das Inhaltsverzeichnis; leer, wenn es zu wenige sind. */
export function tocHeadings(headings: MarkdownHeading[]): MarkdownHeading[] {
  const sections = headings.filter((heading) => heading.depth === 2);
  return sections.length >= TOC_MIN_HEADINGS ? sections : [];
}
