// Unit-Tests für PostgresRateLimitStore (#261) mit gemocktem pg-Client.
//
// Fokus: Query-Shape (ein einzelnes atomares INSERT ... ON CONFLICT ...
// RETURNING statt Read-Modify-Write über zwei Roundtrips) und Fail-Open bei
// DB-Fehlern. Der geteilte Zustand über mehrere Store-Instanzen gegen eine
// ECHTE Postgres wird separat in src/tests/integration/ getestet (pnpm
// test:integration), nicht hier.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PostgresRateLimitStore } from '../rateLimit';
import type { Queryable } from '../db/client';

function fakeDb(rows: unknown[]) {
  const query = vi.fn().mockResolvedValue({ rows });
  return { query } as unknown as Queryable & { query: ReturnType<typeof vi.fn> };
}

describe('PostgresRateLimitStore', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('führt consume() als ein einzelnes atomares Statement plus deterministischem Cleanup aus', async () => {
    const db = fakeDb([{ count: 1, window_start: 0 }]);
    const store = new PostgresRateLimitStore(db);

    await store.consume('hashed-key|contact', { max: 3, windowMs: 10_000 }, 0);

    // Ein atomares INSERT … ON CONFLICT … RETURNING für den Check selbst
    // (kein TOCTOU-anfälliges SELECT + UPDATE), gefolgt vom deterministischen
    // Cleanup abgelaufener Fenster (#133).
    expect(db.query).toHaveBeenCalledTimes(2);
    const [sql, params] = db.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toMatch(/insert into rate_limit_hits/i);
    expect(sql).toMatch(/on conflict/i);
    expect(sql).toMatch(/returning/i);
    expect(params).toEqual(['hashed-key|contact', 0]);

    const [cleanupSql, cleanupParams] = db.query.mock.calls[1] as [string, unknown[]];
    expect(cleanupSql).toMatch(/delete from rate_limit_hits where window_start </i);
    expect(cleanupParams).toEqual([0 - 15 * 60 * 1000]);
  });

  it('erlaubt Requests unterhalb des Limits', async () => {
    const db = fakeDb([{ count: 2, window_start: 0 }]);
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 3, windowMs: 10_000 }, 0);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.remaining).toBe(1);
    }
  });

  it('blockiert, wenn count das Limit überschreitet, mit korrektem retryAfterMs', async () => {
    const db = fakeDb([{ count: 4, window_start: 1_000 }]);
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 3, windowMs: 10_000 }, 5_000);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.retryAfterMs).toBe(1_000 + 10_000 - 5_000);
    }
  });

  it('akzeptiert count/window_start als Postgres-typische String-Werte (bigint/count als text)', async () => {
    const db = fakeDb([{ count: '4', window_start: '1000' }]);
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 3, windowMs: 10_000 }, 5_000);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Number.isNaN(result.retryAfterMs)).toBe(false);
      expect(result.retryAfterMs).toBe(6_000);
    }
  });

  it('max=0 blockiert ohne NaN (Bucket komplett gesperrt)', async () => {
    const db = fakeDb([{ count: 1, window_start: 0 }]);
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 0, windowMs: 5_000 }, 0);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.retryAfterMs).toBe(5_000);
      expect(Number.isNaN(result.retryAfterMs)).toBe(false);
    }
  });

  it('deterministischer Cleanup läuft ohne Zufall bei jedem Schreiben mit dem längsten Bucket-Fenster', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.9999);
    try {
      const db = fakeDb([{ count: 1, window_start: 0 }]);
      const store = new PostgresRateLimitStore(db);

      const now = 10_000_000;
      // Kurzlebiger Bucket (60 s) löst den Cleanup deterministisch aus …
      await store.consume('hashed-key|admin-api', { max: 60, windowMs: 60_000 }, now);

      expect(randomSpy).not.toHaveBeenCalled();
      const cleanupCall = db.query.mock.calls.find(([sql]) =>
        /delete from rate_limit_hits where window_start </i.test(sql as string)
      );
      expect(cleanupCall).toBeDefined();
      // … darf aber nur Einträge löschen, die älter sind als das LÄNGSTE
      // Bucket-Fenster (login: 15 min). Mit now - 60_000 würden
      // aktive Einträge langlebigerer Buckets aus der gemeinsamen Tabelle
      // entfernt und deren Limits zurückgesetzt (Gemini-Finding, PR #277).
      const MAX_BUCKET_WINDOW_MS = 15 * 60 * 1000;
      expect(cleanupCall![1]).toEqual([now - MAX_BUCKET_WINDOW_MS]);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('ein Fehler beim Cleanup verwirft das Rate-Limit-Ergebnis nicht', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ count: 4, window_start: 1_000 }] })
      .mockRejectedValueOnce(new Error('cleanup failed'));
    const db = { query } as unknown as Queryable;
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 3, windowMs: 10_000 }, 5_000);

    expect(result.ok).toBe(false);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('fail-open: gibt ok:true zurück und loggt, wenn die DB-Query fehlschlägt', async () => {
    const query = vi.fn().mockRejectedValue(new Error('connection refused'));
    const db = { query } as unknown as Queryable;
    const store = new PostgresRateLimitStore(db);

    const result = await store.consume('k|contact', { max: 3, windowMs: 10_000 }, 0);

    // Fail-open (siehe Klassen-Doc in rateLimit.ts): ein DB-Ausfall darf
    // Kontaktformular/Login/KI-Endpunkte nicht mit 500 lahmlegen.
    expect(result.ok).toBe(true);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('clear() löscht alle Einträge', async () => {
    const db = fakeDb([]);
    const store = new PostgresRateLimitStore(db);

    await store.clear();

    expect(db.query).toHaveBeenCalledWith(expect.stringMatching(/delete from rate_limit_hits/i));
  });
});
