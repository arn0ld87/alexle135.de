import { describe, expect, it } from 'vitest';
import { COMPARTMENTS, placeBooks, SHELF, thickness } from '../shelf';
import { boxOf, STATIONS } from '../stations';
import { roomById } from '../plan';

const items = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `artikel-${i}`, minutes: 3 + (i % 14) }));

describe('placeBooks', () => {
  it.each([1, 12, 53, 80])('stellt %i Bücher ins Regal, ohne dass sie sich überschneiden', (n) => {
    const books = placeBooks(items(n));
    expect(books).toHaveLength(n);
    expect(books.every(Boolean)).toBe(true);
    for (const [i, { z, width, y }] of COMPARTMENTS.entries()) {
      const row = books.filter((book) => book!.compartment === i).map((book) => book!.place);
      let end = z;
      for (const place of row) {
        expect(place.y).toBe(y);
        expect(place.h).toBeLessThan(SHELF.clear);
        expect(place.z - place.w / 2).toBeGreaterThanOrEqual(end);
        end = place.z + place.w / 2;
      }
      expect(end).toBeLessThanOrEqual(z + width);
    }
  });

  it('beginnt oben links mit dem neuesten Artikel und zeigt an beiden Enden ein Titelbild', () => {
    const books = placeBooks(items(53));
    expect(books[0]).toMatchObject({ compartment: 0, open: true });
    const open = books.filter((book) => book!.open).map((book) => book!.compartment);
    expect(open).toEqual(COMPARTMENTS.flatMap((_, i) => [i, i]));
  });

  it('lässt aus, was nicht mehr hineinpasst, statt zu stapeln', () => {
    const books = placeBooks(items(400));
    expect(books).toHaveLength(400);
    expect(books[0]).toBeDefined();
    expect(books[399]).toBeUndefined();
  });

  it('macht lange Artikel dicker, aber nie unbrauchbar', () => {
    expect(thickness(20)).toBeGreaterThan(thickness(4));
    expect(thickness(500)).toBeLessThan(0.07);
  });
});

describe('STATIONS', () => {
  it('stehen in ihrem Zimmer', () => {
    for (const station of STATIONS) {
      const { bounds } = roomById(station.room);
      const { min, max } = boxOf(station);
      expect(max[0]).toBeGreaterThan(min[0]);
      expect(min[0]).toBeGreaterThanOrEqual(bounds.x[0] - 0.1);
      expect(max[0]).toBeLessThanOrEqual(bounds.x[1] + 0.1);
      expect(min[2]).toBeGreaterThanOrEqual(bounds.z[0] - 0.1);
      expect(max[2]).toBeLessThanOrEqual(bounds.z[1] + 0.1);
    }
  });
});
