import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Pager from '../Pager';
import type { PagerNachricht } from '../../../lib/missions/pager';

const NACHRICHTEN: PagerNachricht[] = [
  { id: 1, art: 'auftrag', zeilen: ['Willkommen.', 'Schritt 1: Leg einen Ordner an.'] },
];

/** Rendert wie der Server, also ohne `window`. */
function serverHtml(spiel: boolean): string {
  vi.stubGlobal('window', undefined);
  try {
    return renderToString(<Pager nachrichten={NACHRICHTEN} spiel={spiel} />);
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('Pager auf dem Server', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it.each([
    ['Staffel 1', false],
    ['Staffel 2', true],
  ])(
    '%s: rendert ohne window und wird im schmalen Fenster ohne Warnung übernommen',
    async (_, spiel) => {
      const ziel = document.createElement('div');
      ziel.innerHTML = serverHtml(spiel);
      document.body.append(ziel);
      expect(ziel.querySelector('[data-testid="pager"]')).not.toBeNull();

      const matchMedia = vi.fn(() => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }));
      vi.stubGlobal('matchMedia', matchMedia);
      const konsole = vi.spyOn(console, 'error').mockImplementation(() => {});
      const nachbesserung = vi.fn();
      const wurzel = await act(async () =>
        hydrateRoot(ziel, <Pager nachrichten={NACHRICHTEN} spiel={spiel} />, {
          onRecoverableError: nachbesserung,
        })
      );
      expect(nachbesserung).not.toHaveBeenCalled();
      expect(konsole).not.toHaveBeenCalled();
      await act(async () => wurzel.unmount());
    }
  );

  it('Staffel 1 fragt die Fensterbreite nicht ab', async () => {
    const abfragen: string[] = [];
    vi.stubGlobal('matchMedia', (q: string) => {
      abfragen.push(q);
      return { matches: false, addEventListener() {}, removeEventListener() {} };
    });
    const ziel = document.createElement('div');
    ziel.innerHTML = serverHtml(false);
    const wurzel = await act(async () => hydrateRoot(ziel, <Pager nachrichten={NACHRICHTEN} />));
    expect(abfragen.filter((q) => q.includes('min-width'))).toEqual([]);
    await act(async () => wurzel.unmount());
  });
});
