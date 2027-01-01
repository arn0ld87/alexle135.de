// Integrationstest für PostgresRateLimitStore (#261): zeigt, dass zwei
// unabhängige Store-Instanzen (= zwei Node-Prozesse/Container in Produktion)
// sich denselben Fixed-Window-Zähler teilen, weil der Zustand in der echten
// Postgres liegt statt im Prozessspeicher — genau das leistet
// InMemoryRateLimitStore NICHT.
//
// Läuft wie admin-login-flow.test.ts über die echte Wegwerf-Postgres, die
// global-setup.ts vor der Suite migriert (siehe dortige Kommentare). Läuft
// NICHT als Teil von `pnpm test:run` (vitest.config.ts schließt
// src/tests/integration/** aus), sondern nur über `pnpm test:integration`.
//
// Zusätzliche defensive Absicherung: falls diese Datei je ohne die reguläre
// globalSetup-Verdrahtung ausgeführt wird, überspringt describe.skipIf klar
// sichtbar statt stillschweigend grün zu laufen.
import { createHash } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import pg from 'pg';
import {
  __resetRateLimitStore,
  checkLimit,
  PostgresRateLimitStore,
  setRateLimitStore,
} from '../../lib/rateLimit';
import type { Queryable } from '../../lib/db/client';

const { Pool } = pg;
const DATABASE_URL = process.env.DATABASE_URL;

describe.skipIf(!DATABASE_URL)(
  'PostgresRateLimitStore – geteilter Zustand über zwei Instanzen (echte Postgres, kein Mock)',
  () => {
    const pool = new Pool({ connectionString: DATABASE_URL, max: 2 });

    beforeEach(async () => {
      await pool.query('delete from rate_limit_hits');
    });

    afterAll(async () => {
      await pool.end();
    });

    it('zwei unabhängige Store-Instanzen teilen sich denselben Fixed-Window-Zähler', async () => {
      const storeA = new PostgresRateLimitStore(pool as unknown as Queryable);
      const storeB = new PostgresRateLimitStore(pool as unknown as Queryable);

      const config = { max: 3, windowMs: 60_000 };
      const now = Date.now();
      const key = `integration-test-shared-limit-${now}|contact`;

      const r1 = await storeA.consume(key, config, now);
      const r2 = await storeB.consume(key, config, now);
      const r3 = await storeA.consume(key, config, now);
      const r4 = await storeB.consume(key, config, now);

      expect(r1.ok).toBe(true);
      expect(r2.ok).toBe(true);
      expect(r3.ok).toBe(true);
      // Vierter Hit über beide Instanzen hinweg überschreitet max=3 — würde bei
      // getrennten In-Memory-Stores (kein geteilter Zustand) fälschlich ok sein.
      expect(r4.ok).toBe(false);
    });

    it('unabhängige Keys bleiben über beide Instanzen getrennt', async () => {
      const storeA = new PostgresRateLimitStore(pool as unknown as Queryable);
      const storeB = new PostgresRateLimitStore(pool as unknown as Queryable);

      const config = { max: 1, windowMs: 60_000 };
      const now = Date.now();
      const keyA = `integration-test-key-a-${now}|contact`;
      const keyB = `integration-test-key-b-${now}|contact`;

      const r1 = await storeA.consume(keyA, config, now);
      const r2 = await storeB.consume(keyB, config, now);

      expect(r1.ok).toBe(true);
      expect(r2.ok).toBe(true);
    });

    it('deterministischer Cleanup löscht abgelaufene Fenster beim nächsten Schreiben und behält aktive', async () => {
      const store = new PostgresRateLimitStore(pool as unknown as Queryable);
      const now = Date.now();
      const expiredKey = `expired-${now}|contact`;
      const activeLongKey = `active-long-${now}|login`;

      await pool.query(
        'insert into rate_limit_hits (key, window_start, count) values ($1, $2, 1), ($3, $4, 1)',
        [expiredKey, now - 16 * 60 * 1000, activeLongKey, now - 5 * 60 * 1000]
      );

      await store.consume(`fresh-${now}|admin-api`, { max: 60, windowMs: 60_000 }, now);

      const remaining = await pool.query<{ key: string }>('select key from rate_limit_hits');
      const keys = remaining.rows.map((row) => row.key);
      expect(keys).not.toContain(expiredKey);
      expect(keys).toContain(activeLongKey);
    });

    it('checkLimit speichert in rate_limit_hits den gesalzenen Hash ohne Klartext-IP', async () => {
      const previousSalt = process.env.CONTACT_IP_SALT;
      const salt = 'integration-test-salt-133';
      process.env.CONTACT_IP_SALT = salt;
      const store = new PostgresRateLimitStore(pool as unknown as Queryable);
      setRateLimitStore(store);
      try {
        const ip = '203.0.113.133';
        const expectedHash = createHash('sha256')
          .update(`${salt}|${ip}`)
          .digest('hex')
          .slice(0, 32);
        const req = new Request('https://example.test/api/contact');
        const result = await checkLimit(req, 'contact', ip);
        expect(result.ok).toBe(true);

        const rows = await pool.query<{ key: string }>('select key from rate_limit_hits');
        expect(rows.rows).toHaveLength(1);
        expect(rows.rows[0]!.key).toBe(`${expectedHash}|contact`);
        expect(rows.rows[0]!.key).not.toContain(ip);
      } finally {
        if (previousSalt === undefined) {
          delete process.env.CONTACT_IP_SALT;
        } else {
          process.env.CONTACT_IP_SALT = previousSalt;
        }
        await __resetRateLimitStore();
      }
    });
  }
);
