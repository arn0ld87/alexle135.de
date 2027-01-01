import { describe, expect, it } from 'vitest';
import { contactMessageStatusSchema, patchMessageSchema, uuidSchema } from '../adminSchemas';

const VALID_UUID = '66af4f34-b7f1-41d7-83d1-21fecb9c52e9';

describe('uuidSchema', () => {
  it('accepts a valid uuid', () => {
    expect(uuidSchema.safeParse(VALID_UUID).success).toBe(true);
  });

  it.each(['not-a-uuid', '', '123', 'post-1', VALID_UUID.slice(0, -1)])(
    'rejects invalid uuid %s',
    (value) => {
      expect(uuidSchema.safeParse(value).success).toBe(false);
    }
  );

  it('rejects non-string values', () => {
    expect(uuidSchema.safeParse(123).success).toBe(false);
    expect(uuidSchema.safeParse(undefined).success).toBe(false);
    expect(uuidSchema.safeParse(null).success).toBe(false);
  });

  it('reports the German message when the id is missing or malformed', () => {
    for (const value of [undefined, null, 42, 'not-a-uuid']) {
      const result = uuidSchema.safeParse(value);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0]?.message).toBe('Ungültige ID.');
    }
  });
});

describe('contactMessageStatusSchema', () => {
  it.each(['open', 'answered', 'spam', 'follow_up'])('accepts %s', (value) => {
    expect(contactMessageStatusSchema.safeParse(value).success).toBe(true);
  });

  it('rejects unknown status values', () => {
    expect(contactMessageStatusSchema.safeParse('done-ish').success).toBe(false);
  });
});

describe('patchMessageSchema', () => {
  it('accepts an id with an optional status', () => {
    expect(patchMessageSchema.safeParse({ id: VALID_UUID, status: 'spam' }).success).toBe(true);
  });

  it('accepts an id with an optional handled flag, defaulting handled elsewhere', () => {
    expect(patchMessageSchema.safeParse({ id: VALID_UUID, handled: false }).success).toBe(true);
    expect(patchMessageSchema.safeParse({ id: VALID_UUID }).success).toBe(true);
  });

  it('rejects an invalid status', () => {
    expect(patchMessageSchema.safeParse({ id: VALID_UUID, status: 'done-ish' }).success).toBe(
      false
    );
  });

  it('requires an id', () => {
    expect(patchMessageSchema.safeParse({ handled: true }).success).toBe(false);
  });
});
