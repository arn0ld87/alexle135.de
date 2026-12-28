import { describe, expect, it } from 'vitest';
import { getReadingTime } from '../readingTime';

const words = (n: number) => Array.from({ length: n }, () => 'wort').join(' ');

describe('getReadingTime', () => {
  it.each([
    ['06 min', '6 Min. Lesezeit'],
    ['14 Min.', '14 Min. Lesezeit'],
    ['5 Min. Lesezeit', '5 Min. Lesezeit'],
  ])('bringt die Angabe „%s“ aus dem Frontmatter ins einheitliche Format', (readingTime, label) => {
    expect(getReadingTime({ data: { readingTime }, body: words(1000) })).toBe(label);
  });

  it('berechnet die Lesezeit mit 200 Wörtern pro Minute und rundet auf', () => {
    expect(getReadingTime({ data: {}, body: words(200) })).toBe('1 Min. Lesezeit');
    expect(getReadingTime({ data: {}, body: words(201) })).toBe('2 Min. Lesezeit');
  });

  it('rechnet selbst, wenn die Angabe keine Zahl enthält', () => {
    expect(getReadingTime({ data: { readingTime: 'bald' }, body: words(401) })).toBe(
      '3 Min. Lesezeit'
    );
  });

  it('nennt ohne Text mindestens eine Minute', () => {
    expect(getReadingTime({ data: {} })).toBe('1 Min. Lesezeit');
  });
});
