import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHECK_ANTWORT_MS,
  MissionEngine,
  formatClock,
  formatDuration,
  type EngineEvent,
  type MissionRunner,
} from '../missionEngine';
import type { V86Mission } from '../missionTypes';

const mission: V86Mission = {
  nr: '01',
  id: 'test-mission',
  title: 'Testmission',
  setup: 'SETUP',
  steps: [
    {
      id: 'a',
      title: 'Ordner anlegen',
      description: 'Lege projekt an.',
      verify: 'VERIFY_A',
      hints: ['Tipp A1', 'Tipp A2'],
      solution: 'mkdir projekt',
      failMessage: 'projekt fehlt noch.',
    },
    {
      id: 'b',
      title: 'Datei anlegen',
      description: 'Lege notiz.txt an.',
      verify: 'VERIFY_B',
      hints: ['Tipp B1'],
      solution: 'touch projekt/notiz.txt',
    },
  ],
  flag: 'FLAG_SCRIPT',
};

// Fake-VM: Skripte werden über ihre Platzhalter erkannt; `state` sagt, welche Prüfung besteht.
function fakeRunner(state: { a: boolean; b: boolean; flag?: string }) {
  const scripts: string[] = [];
  const runner: MissionRunner = {
    run: vi.fn(async (script: string) => {
      scripts.push(script);
      if (script.includes('VERIFY_A')) return { exitCode: state.a ? 0 : 1, output: '' };
      if (script.includes('VERIFY_B')) return { exitCode: state.b ? 0 : 1, output: '' };
      if (script.includes('FLAG_SCRIPT'))
        return { exitCode: 0, output: `${state.flag ?? 'FLAG{zielzustand}'}\n` };
      return { exitCode: 0, output: '' };
    }),
  };
  return { runner, scripts };
}

async function started(state: { a: boolean; b: boolean; flag?: string }, now = () => 1_000) {
  const vm = fakeRunner(state);
  const events: EngineEvent[] = [];
  const engine = new MissionEngine(mission, vm.runner, { now, onEvent: (e) => events.push(e) });
  await engine.start();
  const geloest = () => events.find((e) => e.type === 'vorfall-geloest');
  return { engine, geloest, ...vm };
}

describe('MissionEngine', () => {
  it('führt setup aus und markiert die Mission in der VM als aktiv', async () => {
    const { scripts } = await started({ a: false, b: false });
    expect(scripts[0]).toContain('set -e');
    expect(scripts[0]).toContain('SETUP');
    expect(scripts[0]).toContain('touch /run/mission/active');
  });

  it('bricht ab, wenn setup scheitert', async () => {
    const runner: MissionRunner = { run: async () => ({ exitCode: 1, output: 'kaputt' }) };
    await expect(new MissionEngine(mission, runner).start()).rejects.toThrow(/kaputt/);
  });

  it('zeigt den aktuellen Schritt als Status', async () => {
    const { engine } = await started({ a: false, b: false });
    const reply = await engine.handle('status');
    expect(reply.text).toContain('Schritt 1/2: Ordner anlegen');
    expect(reply.text).toContain('Lege projekt an.');
  });

  it('meldet bei check einen falschen Zustand knapp und bleibt beim Schritt', async () => {
    const { engine } = await started({ a: false, b: false });
    expect(await engine.handle('check')).toEqual({ exitCode: 1, text: 'projekt fehlt noch.' });
    expect(engine.snapshot().stepIndex).toBe(0);
  });

  it('schweigt bei der stillen Prüfung, solange der Zustand nicht stimmt', async () => {
    const { engine } = await started({ a: false, b: false });
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
  });

  it('rückt bei erfülltem Zustand vor, egal über welchen Befehl', async () => {
    const state = { a: false, b: false };
    const { engine } = await started(state);
    state.a = true;
    const reply = await engine.handle('__prompt');
    expect(reply.text).toContain('Schritt 1/2 erfüllt');
    expect(reply.text).toContain('Schritt 2/2: Datei anlegen');
    expect(engine.snapshot().stepIndex).toBe(1);
  });

  it('stuft Tipps ab und setzt sie je Schritt zurück', async () => {
    const state = { a: false, b: false };
    const { engine } = await started(state);
    expect((await engine.handle('hint')).text).toBe('Tipp 1/2: Tipp A1');
    expect((await engine.handle('hint')).text).toBe('Tipp 2/2: Tipp A2');
    expect((await engine.handle('hint')).text).toMatch(/Keine weiteren Tipps/);
    state.a = true;
    await engine.handle('check');
    expect((await engine.handle('hint')).text).toBe('Tipp 1/1: Tipp B1');
  });

  it('gibt die Flagge erst im Zielzustand aus und meldet Zeit und Ergebnis', async () => {
    let t = 1_000;
    const state = { a: true, b: false };
    const { engine, geloest, scripts } = await started(state, () => t);
    await engine.handle('check');
    expect((await engine.handle('flag')).exitCode).toBe(1);

    state.b = true;
    t = 1_000 + 95_000;
    const reply = await engine.handle('check');
    expect(reply.text).toContain(
      'Mission 01 geschafft · Flagge FLAG{zielzustand} · 01:35 · weiter mit `mission next`'
    );
    expect(await engine.handle('flag')).toEqual({ exitCode: 0, text: 'FLAG{zielzustand}' });
    expect(geloest()).toEqual({
      type: 'vorfall-geloest',
      missionId: 'test-mission',
      hintsUsed: 0,
      flag: 'FLAG{zielzustand}',
      withSolution: false,
      durationMs: 95_000,
      finishedAt: 96_000,
    });
    expect(scripts.at(-1)).toBe('rm -f /run/mission/active');
  });

  it('markiert die Flagge nach solve als „mit Lösung“', async () => {
    const state = { a: true, b: true };
    const { engine, geloest } = await started(state);
    expect((await engine.handle('solve')).text).toContain('mkdir projekt');
    await engine.handle('check');
    const reply = await engine.handle('check');
    expect(reply.text).toContain('(mit Lösung)');
    expect(geloest()).toMatchObject({ withSolution: true });
  });

  it('verweigert eine Flagge, die nicht dem Format entspricht', async () => {
    const { engine, geloest } = await started({ a: true, b: true, flag: 'kaputt' });
    await engine.handle('check');
    const reply = await engine.handle('check');
    expect(reply.exitCode).toBe(1);
    expect(engine.snapshot().finishedAt).toBeNull();
    expect(geloest()).toBeUndefined();
  });

  it('entprellt die stille Prüfung: eine neue verdrängt die wartende', async () => {
    const state = { a: false, b: false };
    const { engine, scripts } = await started(state);
    const before = scripts.length;
    const replies = await Promise.all([
      engine.handle('__prompt'),
      engine.handle('__prompt'),
      engine.handle('__prompt'),
    ]);
    expect(replies.every((r) => r.text === '')).toBe(true);
    // Alle drei warteten gleichzeitig: Nur die jüngste prüft, die älteren antworten leer.
    expect(scripts.slice(before).filter((s) => s.includes('VERIFY_A'))).toHaveLength(1);
  });

  it('lässt einen expliziten Befehl wartende stille Prüfungen verdrängen', async () => {
    const state = { a: false, b: false };
    const { engine, scripts } = await started(state);
    const before = scripts.length;
    const [p1, p2, status] = await Promise.all([
      engine.handle('__prompt'),
      engine.handle('__prompt'),
      engine.handle('status'),
    ]);
    expect([p1.text, p2.text]).toEqual(['', '']);
    expect(status.text).toContain('Schritt 1/2');
    expect(scripts.slice(before).filter((s) => s.includes('VERIFY_A'))).toHaveLength(0);
  });

  // #421: Befehle ohne VM-Lauf warten nicht hinter setup oder Prüfung.
  it('beantwortet status sofort, auch während setup und Prüfung noch laufen', async () => {
    let freigeben: () => void = () => {};
    const haengt = new Promise<void>((r) => (freigeben = r));
    const runner: MissionRunner = {
      run: vi.fn(async () => {
        await haengt;
        return { exitCode: 1, output: '' };
      }),
    };
    const engine = new MissionEngine(mission, runner, { now: () => 1_000 });
    const start = engine.start();
    // setup hängt: status antwortet trotzdem, hint wartet bis nach dem setup.
    expect((await engine.handle('status')).text).toContain('Schritt 1/2');
    let tipp = '';
    const hint = engine.handle('hint').then((r) => (tipp = r.text));
    await Promise.resolve();
    expect(tipp).toBe('');
    freigeben();
    await start.catch(() => {});
    await hint;
  });

  it('beantwortet status, Tipp und Lösung sofort, während eine Prüfung läuft', async () => {
    const vm = fakeRunner({ a: false, b: false });
    const engine = new MissionEngine(mission, vm.runner, { now: () => 1_000 });
    await engine.start();
    let freigeben: () => void = () => {};
    vi.mocked(vm.runner.run).mockImplementationOnce(
      () => new Promise((r) => (freigeben = () => r({ exitCode: 1, output: '' })))
    );
    const pruefung = engine.handle('check');
    expect((await engine.handle('status')).text).toContain('Schritt 1/2');
    expect((await engine.handle('hint')).text).toMatch(/^Tipp 1\//);
    expect((await engine.handle('solve')).text).toContain('Lösungsweg');
    freigeben();
    expect((await pruefung).exitCode).not.toBe(0);
  });

  it('verwirft stille Prüfungen, die während des setups aufgelaufen sind', async () => {
    const vm = fakeRunner({ a: false, b: false });
    const engine = new MissionEngine(mission, vm.runner, { now: () => 1_000 });
    const start = engine.start();
    const prompt = engine.handle('__prompt');
    await start;
    expect((await prompt).text).toBe('');
    expect(vm.scripts.filter((s) => s.includes('VERIFY_A'))).toHaveLength(0);
  });

  it('arbeitet überlappende Anfragen nacheinander ab', async () => {
    const state = { a: true, b: false };
    const { engine } = await started(state);
    const [first, second] = await Promise.all([engine.handle('__prompt'), engine.handle('check')]);
    // Die wartende stille Prüfung entfällt, mission check übernimmt.
    expect(first).toEqual({ exitCode: 0, text: '' });
    expect(second.text).toContain('Schritt 1/2 erfüllt');
  });
});

// Schritt mit Artefakt und Diagnose: Die stille Prüfung meldet einen Fehlschlag nur, wenn das
// Artefakt existiert, und nur einmal je Änderung (Fingerabdruck über den Agenten).
const withTarget: V86Mission = {
  ...mission,
  steps: [
    {
      ...mission.steps[0],
      target: 'antwort.txt',
      diagnose: 'DIAG_A',
    },
    mission.steps[1],
  ],
};

function artefactRunner(state: {
  a: boolean;
  b?: boolean;
  exists: boolean;
  fp: string;
  diag: string;
}) {
  const scripts: string[] = [];
  const runner: MissionRunner = {
    run: vi.fn(async (script: string) => {
      scripts.push(script);
      if (script.includes('# artefakt')) {
        return state.exists
          ? { exitCode: 0, output: `${state.fp}\n` }
          : { exitCode: 1, output: '' };
      }
      if (script.includes('# pruefen')) {
        if (state.a) return { exitCode: 0, output: '' };
        const fp = script.includes('fp=') ? `fp=${state.exists ? state.fp : ''}\n` : '';
        return { exitCode: 1, output: `${fp}${state.diag}` };
      }
      if (script.includes('DIAG_A')) return { exitCode: 0, output: state.diag };
      if (script.includes('VERIFY_A')) return { exitCode: state.a ? 0 : 1, output: '' };
      if (script.includes('VERIFY_B')) return { exitCode: state.b ? 0 : 1, output: '' };
      if (script.includes('FLAG_SCRIPT')) return { exitCode: 0, output: 'FLAG{zielzustand}\n' };
      return { exitCode: 0, output: '' };
    }),
  };
  return { runner, scripts };
}

describe('MissionEngine: Fast-Meldung, Abschluss', () => {
  async function setup(
    state: Parameters<typeof artefactRunner>[0],
    onNext?: () => Promise<{ exitCode: number; text: string }>
  ) {
    const vm = artefactRunner(state);
    const engine = new MissionEngine(withTarget, vm.runner, { now: () => 0, onNext });
    await engine.start();
    return { engine, ...vm };
  }

  it('schweigt, solange das Artefakt fehlt', async () => {
    const { engine } = await setup({ a: false, exists: false, fp: '', diag: '' });
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
  });

  it('meldet ein falsches Artefakt genau einmal je Änderung', async () => {
    const state = { a: false, exists: false, fp: 'v1', diag: '' };
    const { engine } = await setup(state);
    state.exists = true;
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 1, text: 'projekt fehlt noch.' });
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
    state.fp = 'v2';
    expect((await engine.handle('__prompt')).text).toBe('projekt fehlt noch.');
    expect(engine.snapshot().feedback).toBe('projekt fehlt noch.');
  });

  it('nimmt die Diagnose vor failMessage, auch bei mission check', async () => {
    const state = {
      a: false,
      exists: false,
      fp: 'v1',
      diag: 'Du hast den Befehl hineingeschrieben.\n',
    };
    const { engine } = await setup(state);
    state.exists = true;
    expect((await engine.handle('__prompt')).text).toBe('Du hast den Befehl hineingeschrieben.');
    expect(await engine.handle('check')).toEqual({
      exitCode: 1,
      text: 'Du hast den Befehl hineingeschrieben.',
    });
  });

  it('schweigt, wenn das Artefakt beim Betreten des Schritts schon unverändert da ist', async () => {
    const state = { a: false, exists: true, fp: 'leer', diag: '' };
    const { engine } = await setup(state);
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
    state.fp = 'geaendert';
    expect((await engine.handle('__prompt')).exitCode).toBe(1);
  });

  it('wiederholt nach mission check die Meldung nicht im Prompt-Hook', async () => {
    const state = { a: false, exists: false, fp: 'v1', diag: '' };
    const { engine } = await setup(state);
    state.exists = true;
    expect((await engine.handle('check')).text).toBe('projekt fehlt noch.');
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
  });

  it('liefert Schrittliste und Abschluss', async () => {
    const state = { a: true, b: false, exists: true, fp: 'v1', diag: '' };
    const { engine } = await setup(state);
    expect(engine.snapshot().stepStates).toEqual(['aktuell', 'offen']);
    await engine.handle('__prompt');
    expect(engine.snapshot().stepStates).toEqual(['erledigt', 'aktuell']);
    state.b = true;
    const reply = await engine.handle('__prompt');
    expect(reply.text).toContain('Mission 01 geschafft · Flagge FLAG{zielzustand} · 00:00');
    expect(engine.snapshot().stepStates).toEqual(['erledigt', 'erledigt']);
  });

  it('reicht mission next an die Seite weiter', async () => {
    const onNext = vi.fn(async () => ({ exitCode: 0, text: 'Weiter mit 02' }));
    const { engine } = await setup({ a: false, exists: false, fp: '', diag: '' }, onNext);
    expect(await engine.handle('next')).toEqual({ exitCode: 0, text: 'Weiter mit 02' });
    expect(onNext).toHaveBeenCalledOnce();
  });
});

describe('formatClock', () => {
  it('formatiert mm:ss', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(402_000)).toBe('06:42');
    expect(formatClock(3_725_000)).toBe('62:05');
  });
});

describe('formatDuration', () => {
  it('formatiert Minuten und Sekunden', () => {
    expect(formatDuration(0)).toBe('0:00 min');
    expect(formatDuration(61_400)).toBe('1:01 min');
  });

  // #400: Mit Pager bleibt das Terminal bei stillen Erfolgen leer, `mission check` antwortet.
  it('successInPager: stille Erfolge leer, mission check weiter mit Text', async () => {
    const state = { a: true, b: false };
    const vm = fakeRunner(state);
    const engine = new MissionEngine(mission, vm.runner, { successInPager: true });
    await engine.start();
    expect((await engine.handle('__prompt')).text).toBe('');
    expect(engine.snapshot().stepIndex).toBe(1);
    state.b = true;
    expect((await engine.handle('__prompt')).text).toBe('');
    expect(engine.snapshot().flag).toBe('FLAG{zielzustand}');
    const plain = new MissionEngine(mission, fakeRunner({ a: true, b: false }).runner, {
      successInPager: true,
    });
    await plain.start();
    expect((await plain.handle('check')).text).toContain('Schritt 1/2 erfüllt');
  });

  // #399: `mission check` mit Diagnose kostet eine Runde zur VM, nicht zwei.
  it('mission check: Prüfung und Diagnose in einem Aufruf', async () => {
    const state = { a: false, exists: false, fp: '', diag: 'Diagnose sagt: falsch.' };
    const vm = artefactRunner(state);
    const engine = new MissionEngine(
      { ...withTarget, steps: [{ ...withTarget.steps[0], target: undefined }, mission.steps[1]] },
      vm.runner
    );
    await engine.start();
    const before = vm.scripts.length;
    expect((await engine.handle('check')).text).toBe('Diagnose sagt: falsch.');
    expect(vm.scripts.length - before).toBe(1);
    state.diag = '';
    expect((await engine.handle('check')).text).toBe('projekt fehlt noch.');
    state.a = true;
    expect((await engine.handle('check')).text).toContain('Schritt 1/2 erfüllt');
  });

  // Codex-Finding zu #399: Agent-Fehler bei `mission check` nicht als Fehlschlag tarnen.
  it('mission check gibt Agent-Fehler weiter, die stille Prüfung schluckt sie', async () => {
    let fail = false;
    const runner: MissionRunner = {
      run: async () => {
        if (fail) throw new Error('Agent-Timeout');
        return { exitCode: 0, output: '' };
      },
    };
    const engine = new MissionEngine(mission, runner);
    await engine.start();
    fail = true;
    await expect(engine.handle('check')).rejects.toThrow('Agent-Timeout');
    expect(await engine.handle('__prompt')).toEqual({ exitCode: 0, text: '' });
  });
});

// Staffel 1, Episode 5 und 7: Die git-Prüfung dauert im Emulator länger, als `mission` wartet.
describe('MissionEngine: langsame Prüfung', () => {
  type Ergebnis = { exitCode: number; output: string };

  /** VM, deren Prüfungen erst antworten, wenn der Test sie auflöst. */
  function langsameVm() {
    const offen: { fertig: (e: Ergebnis) => void; fehler: (e: Error) => void }[] = [];
    const limits: (number | undefined)[] = [];
    const runner: MissionRunner = {
      run: (script, timeoutMs) => {
        if (!script.includes('# pruefen')) return Promise.resolve({ exitCode: 0, output: '' });
        limits.push(timeoutMs);
        return new Promise((fertig, fehler) => offen.push({ fertig, fehler }));
      },
    };
    return { runner, offen, limits };
  }

  async function aufbau() {
    const vm = langsameVm();
    const events: EngineEvent[] = [];
    const engine = new MissionEngine(mission, vm.runner, {
      successInPager: true,
      onEvent: (e) => events.push(e),
    });
    await engine.start();
    vi.useFakeTimers();
    return { ...vm, engine, events };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gibt der Prüfung mehr Zeit, als `mission` in der VM wartet', async () => {
    const { engine, offen, limits } = await aufbau();
    const antwort = engine.handle('check');
    await vi.advanceTimersByTimeAsync(0);
    offen[0].fertig({ exitCode: 0, output: '' });
    expect((await antwort).text).toContain('Schritt 1/2 erfüllt');
    expect(limits[0]).toBe(45_000);
    expect(CHECK_ANTWORT_MS).toBeLessThan(15_000);
  });

  it('antwortet rechtzeitig und zählt eine späte richtige Lösung trotzdem', async () => {
    const { engine, offen, events } = await aufbau();
    const antwort = engine.handle('check');
    await vi.advanceTimersByTimeAsync(CHECK_ANTWORT_MS);
    expect((await antwort).text).toContain('Die Prüfung läuft noch');
    expect(engine.snapshot().stepIndex).toBe(0);
    offen[0].fertig({ exitCode: 0, output: '' });
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.snapshot().stepIndex).toBe(1);
    expect(events.map((e) => e.type)).toEqual(['schritt-erledigt']);
  });

  it('rechnet die Wartezeit hinter einer stillen Prüfung mit ein', async () => {
    const { engine, offen } = await aufbau();
    void engine.handle('__prompt');
    await vi.advanceTimersByTimeAsync(0);
    const antwort = engine.handle('check');
    await vi.advanceTimersByTimeAsync(CHECK_ANTWORT_MS);
    expect(offen).toHaveLength(1);
    expect((await antwort).text).toContain('Die Prüfung läuft noch');
  });

  it('sagt zu einer richtigen Lösung nicht „noch nicht“, wenn die stille Prüfung schneller war', async () => {
    const { engine, offen } = await aufbau();
    const still = engine.handle('__prompt');
    await vi.advanceTimersByTimeAsync(0);
    const antwort = engine.handle('check');
    offen[0].fertig({ exitCode: 0, output: '' });
    await still;
    const { exitCode, text } = await antwort;
    expect(exitCode).toBe(0);
    expect(text).toContain('Schritt 1/2 erfüllt: Ordner anlegen');
    expect(text).toContain('Weiter mit Schritt 2/2: Datei anlegen');
    // Der nächste Schritt wird nicht ungefragt mitgeprüft.
    expect(offen).toHaveLength(1);
  });

  it('meldet einen späten Fehlschlag an die Seite', async () => {
    const { engine, offen, events } = await aufbau();
    const antwort = engine.handle('check');
    await vi.advanceTimersByTimeAsync(CHECK_ANTWORT_MS);
    await antwort;
    offen[0].fertig({ exitCode: 1, output: '' });
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toEqual([
      { type: 'pruefung-meldung', missionId: 'test-mission', text: 'projekt fehlt noch.' },
    ]);
  });

  it.each([124, 137, 143])('hält Abbruch im Gast (exit %i) nicht für falsch gelöst', async (rc) => {
    const { engine, offen } = await aufbau();
    const antwort = engine.handle('check');
    await vi.advanceTimersByTimeAsync(0);
    offen[0].fertig({ exitCode: rc, output: '' });
    const { exitCode, text } = await antwort;
    expect(exitCode).toBe(3);
    expect(text).toContain('zu lange gedauert');
    expect(text).not.toContain('projekt fehlt noch.');
  });

  it('meldet eine abgebrochene stille Prüfung einmal je Schritt', async () => {
    const { engine, offen, events } = await aufbau();
    for (const i of [0, 1]) {
      const antwort = engine.handle('__prompt');
      await vi.advanceTimersByTimeAsync(0);
      if (i === 0) offen[i].fertig({ exitCode: 143, output: '' });
      else offen[i].fehler(new Error('Agent-Timeout'));
      expect((await antwort).text).toBe('');
    }
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'pruefung-meldung' });
  });

  it('meldet einen Abbruch bei der Flagge ehrlich und lässt den letzten Schritt offen', async () => {
    const events: EngineEvent[] = [];
    let flagge: Ergebnis = { exitCode: 143, output: '' };
    const runner: MissionRunner = {
      run: async (script) =>
        script.includes('FLAG_SCRIPT') ? flagge : { exitCode: 0, output: '' },
    };
    const engine = new MissionEngine(mission, runner, { onEvent: (e) => events.push(e) });
    await engine.start();
    await engine.handle('__prompt');
    await engine.handle('__prompt');
    expect(events.map((e) => e.type)).toEqual(['schritt-erledigt', 'pruefung-meldung']);
    expect(engine.snapshot().finishedAt).toBeNull();
    flagge = { exitCode: 0, output: 'FLAG{zielzustand}' };
    expect((await engine.handle('check')).text).toContain('FLAG{zielzustand}');
  });
});
