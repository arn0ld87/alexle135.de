import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashIp, hashIpWithSalt } from '../ipHash';

describe('ipHash', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hashIpWithSalt berechnet die ersten 32 Hex-Zeichen von SHA-256(salt|ip)', () => {
    // Bekannter Referenzwert: sha256("test-salt-133|203.0.113.60").slice(0, 32)
    expect(hashIpWithSalt('203.0.113.60', 'test-salt-133')).toBe(
      'f2c193854aa06e23c4de518f3ff6328f'
    );
    expect(hashIpWithSalt('203.0.113.60', 'other-salt')).not.toBe(
      hashIpWithSalt('203.0.113.60', 'test-salt-133')
    );
    expect(hashIpWithSalt('203.0.113.61', 'test-salt-133')).not.toBe(
      hashIpWithSalt('203.0.113.60', 'test-salt-133')
    );
  });

  it('hashIp nutzt CONTACT_IP_SALT, wenn gesetzt', () => {
    vi.stubEnv('CONTACT_IP_SALT', 'test-salt-133');
    expect(hashIp('203.0.113.60')).toBe('f2c193854aa06e23c4de518f3ff6328f');
  });

  it('hashIp gibt null zurück, wenn CONTACT_IP_SALT fehlt oder leer ist', () => {
    vi.stubEnv('CONTACT_IP_SALT', '');
    expect(hashIp('203.0.113.60')).toBeNull();
  });
});
