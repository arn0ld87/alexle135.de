import { createHash } from 'node:crypto';
import { optionalEnv } from './env';

/**
 * Compute the salted, non-reversible IP hash used for `contact_messages.ip_hash`
 * and rate-limit bucket keys (`rate_limit_hits.key`, #133).
 */
export function hashIpWithSalt(ip: string, salt: string): string {
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 32);
}

/**
 * Hash an IP using `CONTACT_IP_SALT`, or return `null` when the salt is unset.
 */
export function hashIp(ip: string): string | null {
  const salt = optionalEnv('CONTACT_IP_SALT');
  if (!salt) return null;
  return hashIpWithSalt(ip, salt);
}
