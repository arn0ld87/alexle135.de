import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentClient, RUECKSTAND_MAX_MS } from '../agentClient';
import { encodeBase64 } from '../agentProtocol';

/** Zustand eines Versprechens, ohne darauf zu warten (ein Hänger soll rot werden, nicht blockieren). */
function beobachte(promise: Promise<unknown>): () => 'offen' | 'bereit' | 'abgelehnt' {
  let zustand: 'offen' | 'bereit' | 'abgelehnt' = 'offen';
  promise.then(
    () => (zustand = 'bereit'),
    () => (zustand = 'abgelehnt')
  );
  return () => zustand;
}

describe('AgentClient', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ordnet Antworten per ID zu, auch außer der Reihe', async () => {
    const sent: string[] = [];
    const client = new AgentClient((line) => sent.push(line));
    const first = client.run('echo eins');
    const second = client.run('echo zwei');
    expect(sent).toEqual([
      `RUN m1 ${encodeBase64('echo eins')} 29\n`,
      `RUN m2 ${encodeBase64('echo zwei')} 29\n`,
    ]);

    client.feed(`RES m2 1 ${encodeBase64('zwei')}\n`);
    client.feed(`RES m1 0 ${encodeBase64('eins')}\n`);

    await expect(first).resolves.toEqual({ exitCode: 0, output: 'eins' });
    await expect(second).resolves.toEqual({ exitCode: 1, output: 'zwei' });
  });

  it('lehnt bei ERR des Agenten ab', async () => {
    const client = new AgentClient(() => {});
    const result = client.run('true');
    client.feed('ERR m1 bad-base64\n');
    await expect(result).rejects.toThrow('bad-base64');
  });

  it('lehnt nach Timeout ab und ignoriert die späte Antwort', async () => {
    const client = new AgentClient(() => {});
    const result = client.run('sleep 99', 1000);
    const assertion = expect(result).rejects.toThrow('Timeout');
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(() => client.feed('RES m1 0 -\n')).not.toThrow();
  });

  it('ignoriert unbekannte IDs und HELLO', () => {
    const client = new AgentClient(() => {});
    expect(() => client.feed('HELLO 1\nRES zz 0 -\nERR - bad-id\n')).not.toThrow();
  });

  it('waitReady wiederholt PING bis zur ersten Antwort', async () => {
    const sent: string[] = [];
    const client = new AgentClient((line) => sent.push(line));
    const ready = client.waitReady({ intervalMs: 100, attempts: 5 });

    await vi.advanceTimersByTimeAsync(250);
    expect(sent).toEqual(['PING m1\n', 'PING m2\n', 'PING m3\n']);

    client.feed('RES m3 0 -\n');
    await expect(ready).resolves.toBeUndefined();
  });

  it('waitReady gibt nach allen Versuchen auf', async () => {
    const client = new AgentClient(() => {});
    const ready = client.waitReady({ intervalMs: 100, attempts: 2 });
    const assertion = expect(ready).rejects.toThrow('antwortet nicht');
    await vi.advanceTimersByTimeAsync(300);
    await assertion;
  });

  // Unter Last (mehrere Tabs, CPU-Drosselung) antwortet der Gast, braucht aber länger als das
  // Intervall: Die Antwort auf einen früheren PING zählt, sonst wird sie nie rechtzeitig sein.
  it('waitReady zählt eine späte Antwort auf einen früheren PING', async () => {
    const sent: string[] = [];
    const client = new AgentClient((line) => sent.push(line));
    const ready = client.waitReady({ intervalMs: 100, attempts: 10 });
    const zustand = beobachte(ready);

    await vi.advanceTimersByTimeAsync(350);
    expect(sent).toEqual(['PING m1\n', 'PING m2\n', 'PING m3\n', 'PING m4\n']);

    client.feed('RES m1 0 -\n');
    await vi.advanceTimersByTimeAsync(0);
    expect(zustand()).toBe('bereit');
    await expect(ready).resolves.toBeUndefined();
  });

  it('waitReady räumt die offenen PINGs nach der Antwort auf', async () => {
    const client = new AgentClient(() => {});
    const ready = client.waitReady({ intervalMs: 100, attempts: 10 });
    const zustand = beobachte(ready);
    await vi.advanceTimersByTimeAsync(250);
    client.feed('RES m2 0 -\n');
    await vi.advanceTimersByTimeAsync(0);
    expect(zustand()).toBe('bereit');

    expect(vi.getTimerCount()).toBe(0);
    // Auch die späten Antworten auf die übrigen PINGs bleiben folgenlos.
    expect(() => client.feed('RES m1 0 -\nRES m3 0 -\n')).not.toThrow();
  });

  it('waitReady wartet nach dem letzten PING noch ein Intervall auf dessen Antwort', async () => {
    const client = new AgentClient(() => {});
    const ready = client.waitReady({ intervalMs: 100, attempts: 2 });
    await vi.advanceTimersByTimeAsync(150);
    client.feed('RES m2 0 -\n');
    await expect(ready).resolves.toBeUndefined();
  });

  // Staffel 2, Episode 3: Nach Zeitlimits schickte die Seite weiter Läufe, der Gast kam nicht nach.
  describe('Rückstau im Gast', () => {
    /** Client, dessen erster Lauf (m1) hier schon abgelaufen ist, im Gast aber noch arbeitet. */
    async function mitUeberfaelligem() {
      const sent: string[] = [];
      const client = new AgentClient((line) => sent.push(line));
      const erster = expect(client.run('sleep 99', 1000)).rejects.toThrow('Timeout');
      await vi.advanceTimersByTimeAsync(1000);
      await erster;
      return { client, sent, laeufe: () => sent.filter((zeile) => zeile.startsWith('RUN ')) };
    }

    it('schickt nach einem Zeitlimit erst weiter, wenn der Gast den alten Lauf beendet hat', async () => {
      const { client, laeufe } = await mitUeberfaelligem();
      const naechster = client.run('true', 1000);
      const zustand = beobachte(naechster);
      // Das Zeitlimit des wartenden Laufs zählt noch nicht.
      await vi.advanceTimersByTimeAsync(5000);
      expect(laeufe()).toHaveLength(1);
      expect(zustand()).toBe('offen');

      client.feed('RES m1 124 -\n');
      await vi.advanceTimersByTimeAsync(0);
      expect(laeufe()).toHaveLength(2);
      client.feed(`RES m2 0 ${encodeBase64('fertig')}\n`);
      await expect(naechster).resolves.toEqual({ exitCode: 0, output: 'fertig' });
      expect(vi.getTimerCount()).toBe(0);
    });

    it('hält Antworten an `mission` nicht auf', async () => {
      const { client, sent } = await mitUeberfaelligem();
      void client.reply('r1x1', { exitCode: 0, text: 'ok' }).catch(() => {});
      expect(sent.at(-1)).toMatch(/^REPLY /);
    });

    it('wartet nicht ewig auf einen Agenten, der nie antwortet', async () => {
      const { client, laeufe } = await mitUeberfaelligem();
      void client.run('true', 1000).catch(() => {});
      await vi.advanceTimersByTimeAsync(RUECKSTAND_MAX_MS - 1);
      expect(laeufe()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(laeufe()).toHaveLength(2);
    });

    it('schickt sofort weiter, wenn der Agent neu gestartet ist', async () => {
      const { client, laeufe } = await mitUeberfaelligem();
      void client.run('true', 1000).catch(() => {});
      client.feed('HELLO 1\n');
      await vi.advanceTimersByTimeAsync(0);
      expect(laeufe()).toHaveLength(2);
    });
  });
});
