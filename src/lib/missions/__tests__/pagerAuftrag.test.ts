import { describe, expect, it } from 'vitest';
import { auftragAb } from '../pager';

describe('auftragAb', () => {
  it('findet die Zeile, mit der die Aufgabe beginnt', () => {
    expect(auftragAb(['Willkommen.', 'Die Regel.', 'Schritt 1: Halte fest.'])).toBe(2);
  });

  it('nimmt ohne „Schritt n“ die ganze Nachricht', () => {
    expect(auftragAb(['Erledigt: Sichere die Zeile.'])).toBe(0);
    expect(auftragAb(['Der nächste Schritt 1 steht im Satz.'])).toBe(0);
    expect(auftragAb([])).toBe(0);
  });
});
