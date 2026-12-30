import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MS_PAUSE, tippDauer, type PagerNachricht } from '../../../lib/missions/pager';
import Pager from '../Pager';

const n = (id: number, zeilen: string[]): PagerNachricht => ({ id, art: 'auftrag', zeilen });
const text = () => screen.getByTestId('pager-text').textContent ?? '';

function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as never;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  setReducedMotion(false);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Pager', () => {
  it('zeigt ohne Nachricht einen Hinweis und die Figur neutral', () => {
    const { container } = render(<Pager nachrichten={[]} />);
    expect(screen.getByText('Noch keine Nachricht.')).toBeTruthy();
    const img = container.querySelector('img[data-figur]')!;
    expect(img.getAttribute('src')).toBe('/missions/figur/alexander-neutral.webp');
    expect(img.getAttribute('alt')).toBe('');
  });

  it('zeigt ohne Nachricht den übergebenen Hinweis, etwa beim Vorbereiten des Servers', () => {
    render(<Pager nachrichten={[]} spiel leerText="Der Server wird vorbereitet." />);
    expect(screen.getByText('Der Server wird vorbereitet.')).toBeTruthy();
    expect(screen.queryByText('Noch keine Nachricht.')).toBeNull();
  });

  it('setzt die Zeilen im Spielmodus als einen Text mit Leerzeichen dazwischen', () => {
    setReducedMotion(true);
    render(
      <Pager nachrichten={[n(1, ['Rechtsklick öffnet das Menü.', 'Was du speicherst'])]} spiel />
    );
    expect(text()).toBe('Rechtsklick öffnet das Menü. Was du speicherst');
    // Als Spans verlor der gekürzte Absatz im Browser das Leerzeichen am Zeilenende.
    expect(screen.getByTestId('pager-text').querySelector('span')).toBeNull();
  });

  it('wählt die Pose je Nachricht, sonst die Standardpose der Art', () => {
    setReducedMotion(true);
    const { container, rerender } = render(<Pager nachrichten={[n(1, ['x'])]} />);
    const src = () => container.querySelector('img[data-figur]')!.getAttribute('src');
    expect(src()).toBe('/missions/figur/alexander-zeigt.webp');
    rerender(<Pager nachrichten={[n(1, ['x']), { id: 2, art: 'szene', zeilen: ['y'] }]} />);
    expect(src()).toBe('/missions/figur/alexander-urlaub.webp');
    rerender(<Pager nachrichten={[{ id: 3, art: 'auftrag', zeilen: ['z'], pose: 'haare' }]} />);
    expect(src()).toBe('/missions/figur/alexander-haare.webp');
  });

  it('tippt eine neue Nachricht ein und gibt Screenreadern sofort den ganzen Text', () => {
    const { rerender } = render(<Pager nachrichten={[]} />);
    const zeilen = ['Moin, ich bin Alex.', 'Leg einen Ordner an.'];
    rerender(<Pager nachrichten={[n(1, zeilen)]} />);
    expect(screen.getByText('Moin, ich bin Alex. Leg einen Ordner an.')).toBeTruthy();
    expect(text()).not.toContain('Leg einen');
    act(() => void vi.advanceTimersByTime(tippDauer(zeilen) + 100));
    expect(text()).toBe('Moin, ich bin Alex.Leg einen Ordner an.');
  });

  it('tippt eine zweite Nachricht nach einer fertigen von vorn ein', () => {
    const { rerender } = render(<Pager nachrichten={[n(1, ['erste Nachricht'])]} />);
    rerender(<Pager nachrichten={[n(1, ['erste Nachricht']), n(2, ['zweite Nachricht'])]} />);
    expect(text()).not.toContain('zweite');
    act(() => void vi.advanceTimersByTime(tippDauer(['zweite Nachricht']) + 100));
    expect(text()).toBe('zweite Nachricht');
  });

  it('lässt die Figur nur sprechen, solange getippt wird (#422)', () => {
    const { container, rerender } = render(<Pager nachrichten={[]} />);
    const figur = () => container.querySelector('img[data-figur]')!;
    rerender(<Pager nachrichten={[n(1, ['Moin.'])]} />);
    expect(figur().hasAttribute('data-spricht')).toBe(true);
    act(() => void vi.advanceTimersByTime(tippDauer(['Moin.']) + 100));
    expect(figur().hasAttribute('data-spricht')).toBe(false);
  });

  it('zeigt bei reduzierter Bewegung den Text sofort', () => {
    setReducedMotion(true);
    const { rerender } = render(<Pager nachrichten={[]} />);
    rerender(<Pager nachrichten={[n(1, ['Sofort da.'])]} />);
    expect(text()).toBe('Sofort da.');
  });

  it('legt ältere Nachrichten in den aufklappbaren Verlauf, die neueste zuerst', () => {
    setReducedMotion(true);
    render(<Pager nachrichten={[n(1, ['eins']), n(2, ['zwei']), n(3, ['drei'])]} />);
    expect(screen.getByText('Verlauf (2)')).toBeTruthy();
    const items = screen.getByTestId('pager-verlauf').querySelectorAll('li');
    expect([...items].map((li) => li.textContent)).toEqual(['zwei', 'eins']);
    expect(text()).toBe('drei');
  });

  it('klappt den Verlauf über den Schalter in der Kopfzeile auf und zu', () => {
    setReducedMotion(true);
    render(<Pager nachrichten={[n(1, ['eins']), n(2, ['zwei'])]} />);
    const schalter = screen.getByRole('button', { name: 'Verlauf (1)' });
    const liste = () => document.getElementById('pager-verlauf')!;
    expect(schalter.getAttribute('aria-expanded')).toBe('false');
    expect(liste().hidden).toBe(true);
    fireEvent.click(schalter);
    expect(schalter.getAttribute('aria-expanded')).toBe('true');
    expect(liste().hidden).toBe(false);
  });

  it('zeigt Nachrichten nacheinander: erst die Erledigt-Meldung, dann die Szene (#410)', () => {
    const start = n(1, ['Wähle eine Episode.']);
    const { container, rerender } = render(<Pager nachrichten={[start]} />);
    const figur = () => container.querySelector('img[data-figur]')!.getAttribute('data-figur');
    const erledigt: PagerNachricht = { id: 2, art: 'erledigt', zeilen: ['Episode 0 gelöst.'] };
    const beweis: PagerNachricht = { id: 3, art: 'erledigt', zeilen: ['Neues Beweisstück.'] };
    const szene: PagerNachricht = { id: 4, art: 'szene', zeilen: ['Alex im Urlaub.'] };
    // StaffelApp hängt alle drei im selben Callback an.
    rerender(<Pager nachrichten={[start, erledigt, beweis, szene]} />);
    expect(figur()).toBe('grinst');
    act(() => void vi.advanceTimersByTime(tippDauer(erledigt.zeilen) + 100));
    expect(text()).toBe('Episode 0 gelöst.');
    act(() => void vi.advanceTimersByTime(MS_PAUSE - 200));
    expect(text()).toBe('Episode 0 gelöst.');
    act(() => void vi.advanceTimersByTime(200));
    act(() => void vi.advanceTimersByTime(tippDauer(beweis.zeilen) + 100));
    expect(text()).toBe('Neues Beweisstück.');
    act(() => void vi.advanceTimersByTime(MS_PAUSE));
    act(() => void vi.advanceTimersByTime(tippDauer(szene.zeilen) + 100));
    expect(text()).toBe('Alex im Urlaub.');
    expect(figur()).toBe('urlaub');
    // Der Verlauf hat alle älteren in derselben Reihenfolge (neueste zuerst).
    const items = screen.getByTestId('pager-verlauf').querySelectorAll('li');
    expect([...items].map((li) => li.textContent)).toEqual([
      'Neues Beweisstück.',
      'Episode 0 gelöst.',
      'Wähle eine Episode.',
    ]);
  });

  it('wartet auch bei reduzierter Bewegung kurz zwischen zwei Nachrichten', () => {
    setReducedMotion(true);
    const { rerender } = render(<Pager nachrichten={[]} />);
    rerender(<Pager nachrichten={[n(1, ['eins']), n(2, ['zwei'])]} />);
    expect(text()).toBe('eins');
    act(() => void vi.advanceTimersByTime(MS_PAUSE));
    expect(text()).toBe('zwei');
  });

  describe('Staffel 1: lange Nachricht nachlesen', () => {
    // jsdom rechnet kein Layout: Höhen von Hand, 28 Zeilen Text in vier sichtbaren Zeilen.
    function masse(el: HTMLElement, gesamt = 560) {
      Object.defineProperty(el, 'clientHeight', { configurable: true, value: 80 });
      Object.defineProperty(el, 'scrollHeight', { configurable: true, value: gesamt });
    }
    const hinweis = () => screen.queryByTestId('pager-mehr-oben');
    const lang = ['a'.repeat(200), 'b'.repeat(200)];

    it('zeigt den Hinweis nur, solange oben noch Text steht', () => {
      render(<Pager nachrichten={[n(1, lang)]} />);
      const feld = screen.getByTestId('pager-text');
      masse(feld);
      expect(hinweis()).toBeNull();
      feld.scrollTop = 480;
      fireEvent.scroll(feld);
      expect(hinweis()).toBeTruthy();
      feld.scrollTop = 0;
      fireEvent.scroll(feld);
      expect(hinweis()).toBeNull();
    });

    it('reißt beim Tippen niemanden zurück, der hochgescrollt hat, und folgt sonst', () => {
      const { rerender } = render(<Pager nachrichten={[n(1, ['x'])]} />);
      rerender(<Pager nachrichten={[n(1, ['x']), n(2, lang)]} />);
      act(() => vi.advanceTimersByTime(MS_PAUSE + 300));
      const feld = screen.getByTestId('pager-text');
      masse(feld);
      act(() => vi.advanceTimersByTime(200));
      expect(feld.scrollTop).toBe(560);
      feld.scrollTop = 100;
      fireEvent.scroll(feld);
      act(() => vi.advanceTimersByTime(300));
      expect(feld.scrollTop).toBe(100);
      feld.scrollTop = 480;
      fireEvent.scroll(feld);
      masse(feld, 600);
      act(() => vi.advanceTimersByTime(200));
      expect(feld.scrollTop).toBe(600);
    });

    it('bleibt oben, auch wenn der Tipp-Takt vor dem Scroll-Ereignis kommt', () => {
      const { rerender } = render(<Pager nachrichten={[n(1, ['x'])]} />);
      rerender(<Pager nachrichten={[n(1, ['x']), n(2, lang)]} />);
      act(() => vi.advanceTimersByTime(MS_PAUSE + 300));
      const feld = screen.getByTestId('pager-text');
      masse(feld);
      act(() => vi.advanceTimersByTime(200));
      feld.scrollTop = 400;
      act(() => vi.advanceTimersByTime(300));
      expect(feld.scrollTop).toBe(400);
    });

    it('wartet, solange ein Finger aufliegt, und folgt danach weiter', () => {
      const { rerender } = render(<Pager nachrichten={[n(1, ['x'])]} />);
      rerender(<Pager nachrichten={[n(1, ['x']), n(2, lang)]} />);
      act(() => vi.advanceTimersByTime(MS_PAUSE + 300));
      const feld = screen.getByTestId('pager-text');
      masse(feld);
      act(() => vi.advanceTimersByTime(200));
      fireEvent.touchStart(feld);
      masse(feld, 600);
      act(() => vi.advanceTimersByTime(200));
      expect(feld.scrollTop).toBe(560);
      fireEvent.touchEnd(feld);
      expect(feld.scrollTop).toBe(600);
    });

    it('springt bei der nächsten Nachricht wieder ans Ende', () => {
      const { rerender } = render(<Pager nachrichten={[n(1, lang)]} />);
      const feld = screen.getByTestId('pager-text');
      masse(feld);
      feld.scrollTop = 0;
      fireEvent.scroll(feld);
      rerender(<Pager nachrichten={[n(1, lang), n(2, lang)]} />);
      act(() => vi.advanceTimersByTime(MS_PAUSE + 500));
      expect(screen.getByTestId('pager-text').scrollTop).toBe(560);
    });
  });

  it('merkt sich den Ton-Schalter', () => {
    render(<Pager nachrichten={[]} />);
    const button = screen.getByRole('button', { name: 'Ton an' });
    expect(button.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Ton aus' })).toBeTruthy();
    expect(localStorage.getItem('pager:ton')).toBe('aus');
  });

  describe('Spielmodus (#170)', () => {
    const offen = () => {
      setReducedMotion(true);
      render(<Pager spiel nachrichten={[n(1, ['eins']), n(2, ['zwei'])]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Verlauf' }));
      return document.getElementById('pager-verlauf')!;
    };

    it('zeigt den Verlauf als Overlay und schließt ihn per Knopf', () => {
      const verlauf = offen();
      expect(verlauf.hidden).toBe(false);
      expect([...verlauf.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['eins']);
      fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
      expect(verlauf.hidden).toBe(true);
    });

    it('zeigt bei leerem Verlauf einen Hinweis', () => {
      setReducedMotion(true);
      render(<Pager spiel nachrichten={[n(1, ['eins'])]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Verlauf' }));
      expect(screen.getByText('Noch keine früheren Nachrichten.')).toBeTruthy();
    });

    it('schließt per Klick außerhalb, nicht innerhalb', () => {
      const verlauf = offen();
      fireEvent.pointerDown(verlauf);
      expect(verlauf.hidden).toBe(false);
      fireEvent.pointerDown(document.body);
      expect(verlauf.hidden).toBe(true);
    });

    it('R3: Escape mit Fokus im Terminal lässt den Verlauf offen, sonst schließt er', () => {
      const verlauf = offen();
      const terminal = document.createElement('div');
      terminal.className = 'xterm';
      const eingabe = document.createElement('textarea');
      terminal.append(eingabe);
      document.body.append(terminal);
      eingabe.focus();
      fireEvent.keyDown(eingabe, { key: 'Escape' });
      expect(verlauf.hidden).toBe(false);
      (document.activeElement as HTMLElement).blur();
      const ausserhalb = document.createElement('button');
      document.body.append(ausserhalb);
      ausserhalb.focus();
      fireEvent.keyDown(ausserhalb, { key: 'Escape' });
      expect(verlauf.hidden).toBe(true);
      terminal.remove();
      ausserhalb.remove();
    });
  });
});
