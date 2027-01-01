import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkLimit,
  enforceLimit,
  getClientIp,
  InMemoryRateLimitStore,
  setRateLimitStore,
  __resetRateLimitStore,
  type RateLimitStore,
} from '../rateLimit';

function makeRequest(ip: string | null, header: string = 'x-forwarded-for') {
  const headers = new Headers();
  if (ip) headers.set(header, ip);
  return new Request('https://example.test/api/contact', { headers });
}

describe('rateLimit', () => {
  beforeEach(async () => {
    await __resetRateLimitStore();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  // ---------------------------------------------------------------------------
  // getClientIp: Proxy-Trust (#261)
  // ---------------------------------------------------------------------------

  describe('getClientIp – ohne TRUST_PROXY (Default)', () => {
    it('ignoriert ein gefälschtes X-Forwarded-For und nutzt clientAddress', () => {
      const req = makeRequest('203.0.113.5, 10.0.0.1');
      expect(getClientIp(req, '198.51.100.20')).toBe('198.51.100.20');
    });

    it('ignoriert X-Real-IP und nutzt clientAddress', () => {
      const req = makeRequest('198.51.100.7', 'x-real-ip');
      expect(getClientIp(req, '198.51.100.20')).toBe('198.51.100.20');
    });

    it('ignoriert CF-Connecting-IP auch mit Cloudflare-Hop ohne TRUST_PROXY', () => {
      const headers = new Headers({
        'x-forwarded-for': '203.0.113.5, 173.245.48.1',
        'cf-connecting-ip': '198.51.100.9',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      expect(getClientIp(req, '198.51.100.20')).toBe('198.51.100.20');
    });

    it('gibt "unknown" zurück, wenn weder ein Forwarded-Header vertraut wird noch clientAddress vorliegt', () => {
      const req = makeRequest('203.0.113.5'); // Header vorhanden, aber ohne Trust irrelevant
      expect(getClientIp(req)).toBe('unknown');
    });
  });

  describe('getClientIp – mit TRUST_PROXY=true (Traefik-Deployment)', () => {
    beforeEach(() => {
      vi.stubEnv('TRUST_PROXY', 'true');
    });

    it('liest den letzten (rightmost) X-Forwarded-For-Eintrag statt des ersten', () => {
      // Erstes Element ist client-fälschbar; Traefik hängt den tatsächlich
      // gesehenen Peer als letztes Element an (Default-Verhalten ohne
      // notAppendXForwardedFor, siehe docs/architecture.md).
      const req = makeRequest('9.9.9.9, 203.0.113.9');
      expect(getClientIp(req, '10.0.0.5')).toBe('203.0.113.9');
    });

    it('Spoofing des ersten XFF-Elements ändert die effektive IP nicht', () => {
      const spoofedA = makeRequest('1.1.1.1, 203.0.113.9');
      const spoofedB = makeRequest('evil-fake-ip, 203.0.113.9');
      expect(getClientIp(spoofedA)).toBe('203.0.113.9');
      expect(getClientIp(spoofedB)).toBe('203.0.113.9');
      expect(getClientIp(spoofedA)).toBe(getClientIp(spoofedB));
    });

    it('fällt auf X-Real-IP zurück, wenn X-Forwarded-For fehlt', () => {
      const req = makeRequest('198.51.100.7', 'x-real-ip');
      expect(getClientIp(req)).toBe('198.51.100.7');
    });

    it('nutzt CF-Connecting-IP, wenn der letzte XFF-Hop ein Cloudflare-IPv4-Edge ist', () => {
      const headers = new Headers({
        'x-forwarded-for': '1.1.1.1, 173.245.48.1',
        'cf-connecting-ip': '198.51.100.42',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      expect(getClientIp(req, '10.0.0.5')).toBe('198.51.100.42');
    });

    it('nutzt CF-Connecting-IP, wenn der letzte XFF-Hop ein Cloudflare-IPv6-Edge ist', () => {
      const headers = new Headers({
        'x-forwarded-for': '1.1.1.1, 2606:4700::1',
        'cf-connecting-ip': '2001:db8::7',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      expect(getClientIp(req, '10.0.0.5')).toBe('2001:db8::7');
    });

    it('nutzt CF-Connecting-IP bei IPv4-mapped IPv6 Cloudflare-Hop (::ffff:173.245.48.1)', () => {
      const headers = new Headers({
        'x-forwarded-for': '9.9.9.9, ::ffff:173.245.48.1',
        'cf-connecting-ip': ' 198.51.100.42 ',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      expect(getClientIp(req, '10.0.0.5')).toBe('198.51.100.42');
    });

    it('ignoriert gefälschtes CF-Connecting-IP, wenn der letzte XFF-Hop kein Cloudflare-Edge ist', () => {
      const headers = new Headers({
        'x-forwarded-for': '173.245.48.1, 198.51.100.20',
        'cf-connecting-ip': '203.0.113.99',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      // Auch ein gefälschter erster XFF-Eintrag aus dem Cloudflare-Bereich zählt nicht.
      expect(getClientIp(req, '10.0.0.5')).toBe('198.51.100.20');
    });

    it('ignoriert gefälschtes CF-Connecting-IP bei nicht-Cloudflare IPv4-mapped IPv6 Hop', () => {
      const headers = new Headers({
        'x-forwarded-for': '::ffff:198.51.100.1',
        'cf-connecting-ip': '203.0.113.99',
      });
      const req = new Request('https://example.test/api/contact', { headers });
      expect(getClientIp(req, '10.0.0.5')).toBe('::ffff:198.51.100.1');
    });

    it('fällt bei Cloudflare-Hop auf den letzten XFF-Hop zurück, wenn CF-Connecting-IP fehlt, leer oder ungültig ist', () => {
      for (const value of [null, '', '   ', 'not-an-ip']) {
        const headers = new Headers({ 'x-forwarded-for': '173.245.63.255' });
        if (value !== null) headers.set('cf-connecting-ip', value);
        const req = new Request('https://example.test/api/contact', { headers });
        expect(getClientIp(req, '10.0.0.5')).toBe('173.245.63.255');
      }
    });

    it('beachtet Cloudflare-CIDR-Grenzen exakt (IPv4 /20 und IPv6 /29)', () => {
      const insideV6 = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '2a06:98c7:ffff::1',
          'cf-connecting-ip': '198.51.100.10',
        },
      });
      const outsideV6 = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '2a06:98c8::1',
          'cf-connecting-ip': '198.51.100.10',
        },
      });
      const outsideV4 = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '173.245.64.0',
          'cf-connecting-ip': '198.51.100.10',
        },
      });
      expect(getClientIp(insideV6)).toBe('198.51.100.10');
      expect(getClientIp(outsideV6)).toBe('2a06:98c8::1');
      expect(getClientIp(outsideV4)).toBe('173.245.64.0');
    });

    it('ignoriert CF-Connecting-IP, wenn X-Forwarded-For und X-Real-IP fehlen (kein Cloudflare-Hop)', () => {
      const req = makeRequest('198.51.100.9', 'cf-connecting-ip');
      expect(getClientIp(req, '198.51.100.20')).toBe('198.51.100.20');
      expect(getClientIp(req)).toBe('unknown');
    });

    it('wirft bei IPv6-Zone-IDs im letzten XFF-Hop nicht und ignoriert CF-Connecting-IP', () => {
      for (const hop of [
        'fe80::1%en0.local',
        '::ffff:173.245.48.1%eth0',
        '2001:db8::%eth0',
        '2606:4700::1%eth0',
      ]) {
        const req = new Request('https://example.test/api/contact', {
          headers: {
            'x-forwarded-for': hop,
            'cf-connecting-ip': '198.51.100.42',
          },
        });
        expect(() => getClientIp(req, '10.0.0.5')).not.toThrow();
        expect(getClientIp(req, '10.0.0.5')).toBe(hop);
      }
    });

    it('ignoriert CF-Connecting-IP mit IPv6-Zone-ID auch hinter Cloudflare-Hop', () => {
      const req = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '173.245.48.1',
          'cf-connecting-ip': 'fe80::1%eth0',
        },
      });
      expect(getClientIp(req, '10.0.0.5')).toBe('173.245.48.1');
    });

    it('behandelt ungültiges XFF, abschließendes ::, volles 8-Gruppen-IPv6 und externes IPv4-mapped IPv6 korrekt', () => {
      const nonIp = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': 'not-an-ip',
          'cf-connecting-ip': '198.51.100.42',
        },
      });
      const trailingDoubleColon = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '2606:4700::',
          'cf-connecting-ip': '198.51.100.42',
        },
      });
      const fullEightGroups = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '2606:4700:0000:0000:0000:0000:0000:0001',
          'cf-connecting-ip': '198.51.100.42',
        },
      });
      const outsideMappedV4 = new Request('https://example.test/api/contact', {
        headers: {
          'x-forwarded-for': '::ffff:173.245.64.0',
          'cf-connecting-ip': '198.51.100.42',
        },
      });

      expect(getClientIp(nonIp)).toBe('not-an-ip');
      expect(getClientIp(trailingDoubleColon)).toBe('198.51.100.42');
      expect(getClientIp(fullEightGroups)).toBe('198.51.100.42');
      expect(getClientIp(outsideMappedV4)).toBe('::ffff:173.245.64.0');
    });

    it('fällt auf clientAddress zurück, wenn kein Forwarded-Header gesetzt ist', () => {
      const req = makeRequest(null);
      expect(getClientIp(req, '198.51.100.20')).toBe('198.51.100.20');
    });

    it('gibt "unknown" zurück, wenn weder Header noch clientAddress vorhanden sind', () => {
      const req = makeRequest(null);
      expect(getClientIp(req)).toBe('unknown');
    });
  });

  // ---------------------------------------------------------------------------
  // checkLimit / enforceLimit: Bucket- und Fenster-Logik
  // ---------------------------------------------------------------------------
  // Diese Tests testen NICHT die IP-Ableitung (siehe getClientIp-Blöcke oben) —
  // sie übergeben die "Identität" des Anrufers direkt als clientAddress, damit
  // sie unabhängig von Proxy-Trust-Logik bleiben.

  describe('checkLimit', () => {
    it('allows requests within the bucket limit', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) {
        const result = await checkLimit(req, 'contact', '203.0.113.10');
        expect(result.ok).toBe(true);
      }
    });

    it('blocks the request that exceeds the limit and reports retry-after', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) await checkLimit(req, 'contact', '203.0.113.11');
      const blocked = await checkLimit(req, 'contact', '203.0.113.11');
      expect(blocked.ok).toBe(false);
      if (!blocked.ok) {
        expect(blocked.retryAfterMs).toBeGreaterThan(0);
      }
    });

    it('resets after the window passes', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) await checkLimit(req, 'contact', '203.0.113.12');
      expect((await checkLimit(req, 'contact', '203.0.113.12')).ok).toBe(false);

      vi.advanceTimersByTime(10 * 60 * 1000 + 1);

      const result = await checkLimit(req, 'contact', '203.0.113.12');
      expect(result.ok).toBe(true);
    });

    it('tracks different IPs independently', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) await checkLimit(req, 'contact', '203.0.113.20');
      expect((await checkLimit(req, 'contact', '203.0.113.20')).ok).toBe(false);
      expect((await checkLimit(req, 'contact', '203.0.113.21')).ok).toBe(true);
    });

    it('tracks different buckets independently', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) await checkLimit(req, 'contact', '203.0.113.30');
      expect((await checkLimit(req, 'contact', '203.0.113.30')).ok).toBe(false);
      expect((await checkLimit(req, 'login', '203.0.113.30')).ok).toBe(true);
    });

    it('enforces the bucket under parallel requests (atomic consume)', async () => {
      const req = makeRequest(null);
      // 4 gleichzeitige Requests, contact-max = 3. Mit nicht-atomarem
      // read-modify-write würden alle den leeren Stand lesen → 4× ok (Race).
      const results = await Promise.all(
        Array.from({ length: 4 }, () => checkLimit(req, 'contact', '203.0.113.99'))
      );
      expect(results.filter((r) => r.ok)).toHaveLength(3);
      expect(results.filter((r) => !r.ok)).toHaveLength(1);
    });
  });

  describe('enforceLimit', () => {
    it('returns null when under the limit', async () => {
      const req = makeRequest(null);
      expect(await enforceLimit(req, 'contact', '203.0.113.40')).toBeNull();
    });

    it('returns a 429 response with Retry-After when over the limit', async () => {
      const req = makeRequest(null);
      for (let i = 0; i < 3; i++) await enforceLimit(req, 'contact', '203.0.113.41');
      const response = await enforceLimit(req, 'contact', '203.0.113.41');
      expect(response).not.toBeNull();
      expect(response!.status).toBe(429);
      expect(response!.headers.get('Retry-After')).toBeTruthy();
      const body = await response!.json();
      expect(body).toHaveProperty('error');
    });
  });

  // ---------------------------------------------------------------------------
  // InMemoryRateLimitStore: cleanup
  // ---------------------------------------------------------------------------

  describe('InMemoryRateLimitStore – cleanup', () => {
    it('runCleanup removes expired entries', async () => {
      const store = new InMemoryRateLimitStore();
      // Manually seed a stale entry (older than the contact window of 10 min).
      const staleTs = Date.now() - 11 * 60 * 1000;
      await store.setTimestamps('203.0.113.50|contact', [staleTs]);

      // Advance fake timers so Date.now() returns a later value.
      vi.advanceTimersByTime(11 * 60 * 1000);

      store.runCleanup();

      expect(await store.getTimestamps('203.0.113.50|contact')).toHaveLength(0);
    });

    it('runCleanup keeps fresh entries', async () => {
      const store = new InMemoryRateLimitStore();
      const freshTs = Date.now();
      await store.setTimestamps('203.0.113.51|contact', [freshTs]);

      store.runCleanup();

      expect(await store.getTimestamps('203.0.113.51|contact')).toHaveLength(1);
    });

    it('runCleanup removes entries for unknown buckets', async () => {
      const store = new InMemoryRateLimitStore();
      await store.setTimestamps('203.0.113.52|nonexistent-bucket', [Date.now()]);

      store.runCleanup();

      expect(await store.getTimestamps('203.0.113.52|nonexistent-bucket')).toHaveLength(0);
    });

    it('clear() stops the cleanup timer and empties the store', async () => {
      const store = new InMemoryRateLimitStore();
      store.startCleanup(1000);
      await store.setTimestamps('203.0.113.53|contact', [Date.now()]);

      await store.clear();

      expect(await store.getTimestamps('203.0.113.53|contact')).toHaveLength(0);
    });

    it('consume with max=0 blocks with windowMs retry (no NaN)', async () => {
      const store = new InMemoryRateLimitStore();
      const result = await store.consume(
        '203.0.113.80|contact',
        { max: 0, windowMs: 5000 },
        Date.now()
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.retryAfterMs).toBe(5000);
        expect(Number.isNaN(result.retryAfterMs)).toBe(false);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Store-Austauschbarkeit
  // ---------------------------------------------------------------------------

  describe('setRateLimitStore – store swappability', () => {
    afterEach(async () => {
      // Restore default InMemoryRateLimitStore after each swappability test.
      await __resetRateLimitStore();
    });

    it('custom store receives hashed key without plaintext IP via checkLimit', async () => {
      vi.stubEnv('CONTACT_IP_SALT', 'test-salt-133');
      const consumed: Array<{ key: string; config: { max: number; windowMs: number } }> = [];

      const customStore: RateLimitStore = {
        async consume(key, config) {
          consumed.push({ key, config });
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      };

      setRateLimitStore(customStore);

      const req = makeRequest(null);
      const result = await checkLimit(req, 'contact', '203.0.113.60');
      const sameAgain = await checkLimit(req, 'contact', '203.0.113.60');
      const otherIp = await checkLimit(req, 'contact', '203.0.113.61');

      expect(result.ok).toBe(true);
      expect(sameAgain.ok).toBe(true);
      expect(otherIp.ok).toBe(true);
      expect(consumed).toHaveLength(3);
      // Bekannter SHA-256("test-salt-133|203.0.113.60").slice(0, 32) — identisch zu contact_messages.ip_hash.
      expect(consumed[0]!.key).toBe('f2c193854aa06e23c4de518f3ff6328f|contact');
      expect(consumed[0]!.key).not.toContain('203.0.113.60');
      expect(consumed[1]!.key).toBe(consumed[0]!.key);
      expect(consumed[2]!.key).not.toBe(consumed[0]!.key);
      expect(consumed[2]!.key).not.toContain('203.0.113.61');
      expect(consumed[0]!.config.max).toBe(3);
    });

    it('hashes rate-limit key even when CONTACT_IP_SALT is unset outside production', async () => {
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('CONTACT_IP_SALT', '');
      const consumedKeys: string[] = [];

      setRateLimitStore({
        async consume(key, config) {
          consumedKeys.push(key);
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      });

      await checkLimit(makeRequest(null), 'contact', '203.0.113.62');
      await checkLimit(makeRequest(null), 'contact', '203.0.113.62');
      await checkLimit(makeRequest(null), 'contact', '203.0.113.63');

      expect(consumedKeys[0]).toMatch(/^[0-9a-f]{32}\|contact$/);
      expect(consumedKeys[0]).not.toContain('203.0.113.62');
      expect(consumedKeys[1]).toBe(consumedKeys[0]);
      expect(consumedKeys[2]).not.toBe(consumedKeys[0]);
      expect(consumedKeys[2]).not.toContain('203.0.113.63');
    });

    it('throws loudly in production when CONTACT_IP_SALT is missing', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('CONTACT_IP_SALT', '');

      setRateLimitStore({
        async consume(_key, config) {
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      });

      await expect(checkLimit(makeRequest(null), 'contact', '203.0.113.64')).rejects.toThrow(
        /CONTACT_IP_SALT/
      );
    });

    it('custom store decision is respected for blocking', async () => {
      const customStore: RateLimitStore = {
        consume: async () => ({ ok: false, retryAfterMs: 5000 }),
        async clear() {},
      };

      setRateLimitStore(customStore);

      const req = makeRequest(null);
      const result = await checkLimit(req, 'contact', '203.0.113.61');

      expect(result.ok).toBe(false);
    });

    it('lazy Prod-Auto-Wiring überschreibt einen explizit gesetzten Store nicht', async () => {
      // Simuliert Produktionsbedingungen (NODE_ENV=production + DATABASE_URL):
      // die Lazy-Initialisierung beim ersten checkLimit darf einen zuvor via
      // setRateLimitStore() gewählten Store NICHT durch PostgresRateLimitStore
      // ersetzen (Gemini-Finding, PR #277: kein Import-Seiteneffekt mehr,
      // Store-Wahl beim ersten Zugriff).
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('DATABASE_URL', 'postgresql://user:pw@localhost:5432/db');
      vi.stubEnv('CONTACT_IP_SALT', 'prod-salt-133');

      const consumedKeys: string[] = [];
      const customStore: RateLimitStore = {
        consume: async (key, config) => {
          consumedKeys.push(key);
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      };
      setRateLimitStore(customStore);

      const result = await checkLimit(makeRequest(null), 'contact', '203.0.113.90');

      expect(result.ok).toBe(true);
      expect(consumedKeys).toHaveLength(1);
      expect(consumedKeys[0]).toMatch(/^[0-9a-f]{32}\|contact$/);
      expect(consumedKeys[0]).not.toContain('203.0.113.90');
    });

    it('store is replaceable multiple times', async () => {
      const calls: string[] = [];

      const storeA: RateLimitStore = {
        consume: async (_key, config) => {
          calls.push('A');
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      };
      const storeB: RateLimitStore = {
        consume: async (_key, config) => {
          calls.push('B');
          return { ok: true, remaining: config.max - 1, resetMs: config.windowMs };
        },
        async clear() {},
      };

      setRateLimitStore(storeA);
      await checkLimit(makeRequest(null), 'contact', '203.0.113.70');

      setRateLimitStore(storeB);
      await checkLimit(makeRequest(null), 'contact', '203.0.113.71');

      expect(calls).toEqual(['A', 'B']);
    });
  });
});
