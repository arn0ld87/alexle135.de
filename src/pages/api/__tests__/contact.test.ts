import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createContactMessageMock, enforceLimitMock } = vi.hoisted(() => ({
  createContactMessageMock: vi.fn(),
  enforceLimitMock: vi.fn(),
}));

vi.mock('../../../lib/db/repositories', () => ({
  createContactMessage: createContactMessageMock,
}));

vi.mock('../../../lib/rateLimit', () => ({
  enforceLimit: enforceLimitMock,
  getClientIp: vi.fn(() => '127.0.0.1'),
}));

vi.mock('../../../lib/env', () => ({
  optionalEnv: vi.fn((key: string) => (key === 'CONTACT_IP_SALT' ? null : undefined)),
  requirePublicEnv: vi.fn((key: string) => `mock-${key}`),
}));

import { POST } from '../contact';

function makeRequest(
  body: Record<string, unknown>,
  opts: { origin?: string | null; accept?: string; userAgent?: string } = {}
): Request {
  const origin = opts.origin === undefined ? 'https://alex-schneider.dev' : opts.origin;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (origin !== null) headers.origin = origin;
  if (opts.accept) headers.accept = opts.accept;
  if (opts.userAgent) headers['user-agent'] = opts.userAgent;

  return new Request('https://alex-schneider.dev/api/contact', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

const validBody = {
  name: 'Test User',
  email: 'test@example.com',
  message: 'Das ist eine Testnachricht mit mehr als 10 Zeichen.',
};

describe('POST /api/contact', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    enforceLimitMock.mockReturnValue(null);
    createContactMessageMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    consoleLogSpy.mockRestore();
  });

  it('rejects missing Origin headers', async () => {
    const res = await POST({ request: makeRequest(validBody, { origin: null }) } as never);

    expect(res.status).toBe(403);
    expect(createContactMessageMock).not.toHaveBeenCalled();
  });

  it('silently accepts honeypot submissions without writing to the database', async () => {
    const res = await POST({
      request: makeRequest({ ...validBody, website: 'https://spam.example' }),
    } as never);

    expect(res.status).toBe(200);
    expect(createContactMessageMock).not.toHaveBeenCalled();
  });

  it('stores valid contact messages through the Postgres repository', async () => {
    const res = await POST({
      request: makeRequest(validBody, { userAgent: 'Vitest' }),
    } as never);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(createContactMessageMock).toHaveBeenCalledWith({
      name: validBody.name,
      email: validBody.email,
      message: validBody.message,
      ip_hash: null,
      user_agent: 'Vitest',
    });
  });

  it('returns 500 and logs structured error without PII when the repository write fails', async () => {
    const pgError = Object.assign(new Error('db down'), {
      code: '23502',
      detail: `Failing row contains (1, ${validBody.name}, ${validBody.email}, ${validBody.message}, 127.0.0.1).`,
      hint: `Check payload for ${validBody.email}`,
      constraint: 'contact_messages_email_not_null',
      payload: validBody,
    });
    createContactMessageMock.mockRejectedValue(pgError);

    const res = await POST({ request: makeRequest(validBody) } as never);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Nachricht konnte nicht gespeichert werden.' });

    const logs = consoleErrorSpy.mock.calls.map(([line]) => JSON.parse(line as string));
    expect(logs).toHaveLength(2);
    const errorLog = logs.find((entry) => entry.message === 'db down');
    const completionLog = logs.find((entry) => entry.status === 500);
    expect(errorLog).toMatchObject({
      level: 'error',
      route: '/api/contact',
      method: 'POST',
      message: 'db down',
      code: '23502',
      constraint: 'contact_messages_email_not_null',
    });
    expect(typeof errorLog.requestId).toBe('string');
    expect(errorLog.requestId).not.toHaveLength(0);
    expect(completionLog?.requestId).toBe(errorLog.requestId);

    const allLogOutput = consoleErrorSpy.mock.calls.map(([line]) => String(line)).join('\n');
    expect(allLogOutput).not.toContain(validBody.name);
    expect(allLogOutput).not.toContain(validBody.email);
    expect(allLogOutput).not.toContain(validBody.message);
    expect(allLogOutput).not.toContain('127.0.0.1');
    expect(allLogOutput).not.toContain('Failing row contains');
    expect(allLogOutput).not.toContain('Check payload');
    expect(errorLog.detail).toBeUndefined();
    expect(errorLog.hint).toBeUndefined();
    expect(errorLog.payload).toBeUndefined();
  });

  it('redirects HTML form submits to ?fehler=server and logs structured error without PII', async () => {
    createContactMessageMock.mockRejectedValue(new Error('connection reset'));

    const res = await POST({
      request: makeRequest(validBody, { accept: 'text/html' }),
    } as never);

    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/kontakt/?fehler=server');

    const errorLogs = consoleErrorSpy.mock.calls.map(([line]) => JSON.parse(line as string));
    const completionLogs = consoleLogSpy.mock.calls.map(([line]) => JSON.parse(line as string));
    expect(errorLogs).toHaveLength(1);
    expect(completionLogs).toHaveLength(1);
    expect(errorLogs[0]).toMatchObject({
      level: 'error',
      route: '/api/contact',
      method: 'POST',
      message: 'connection reset',
    });
    expect(completionLogs[0]).toMatchObject({
      route: '/api/contact',
      method: 'POST',
      status: 303,
      requestId: errorLogs[0].requestId,
    });
    const allLogOutput = [...consoleErrorSpy.mock.calls, ...consoleLogSpy.mock.calls]
      .map(([line]) => String(line))
      .join('\n');
    expect(allLogOutput).not.toContain(validBody.name);
    expect(allLogOutput).not.toContain(validBody.email);
    expect(allLogOutput).not.toContain(validBody.message);
    expect(allLogOutput).not.toContain('127.0.0.1');
  });
});
