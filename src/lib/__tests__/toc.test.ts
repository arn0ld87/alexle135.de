import { describe, expect, it } from 'vitest';
import { tocHeadings } from '../toc';

const heading = (depth: number, text: string) => ({ depth, text, slug: text });

describe('tocHeadings', () => {
  it('nimmt nur H2-Überschriften in Reihenfolge', () => {
    const result = tocHeadings([
      heading(2, 'a'),
      heading(3, 'a1'),
      heading(2, 'b'),
      heading(2, 'c'),
      heading(2, 'd'),
    ]);
    expect(result.map((h) => h.text)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('bleibt bei weniger als vier H2 leer', () => {
    expect(
      tocHeadings([heading(2, 'a'), heading(2, 'b'), heading(2, 'c'), heading(3, 'c1')])
    ).toEqual([]);
  });
});
