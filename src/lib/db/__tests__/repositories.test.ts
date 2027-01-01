import { describe, expect, it, vi } from 'vitest';

import {
  createContactMessage,
  deleteContactMessage,
  getAdminDashboardStats,
  listContactMessages,
  setContactMessageHandled,
  setContactMessageStatus,
  type Queryable,
} from '../repositories';

function makeDb(
  rows: Record<string, unknown>[] = []
): Queryable & { query: ReturnType<typeof vi.fn> } {
  return {
    query: vi.fn().mockResolvedValue({ rows }),
  };
}

describe('db repositories', () => {
  it('inserts contact messages with audit metadata', async () => {
    const db = makeDb();

    await createContactMessage(
      {
        name: 'Alex',
        email: 'alex@example.com',
        message: 'Hallo aus dem Kontaktformular',
        ip_hash: 'hash-1',
        user_agent: 'Vitest',
      },
      db
    );

    expect(db.query).toHaveBeenCalledWith(expect.stringContaining('insert into contact_messages'), [
      'Alex',
      'alex@example.com',
      'Hallo aus dem Kontaktformular',
      'hash-1',
      'Vitest',
    ]);
  });

  it('lists unhandled contact messages with the handled filter', async () => {
    const db = makeDb([{ id: 'msg-1', handled: false }]);

    const rows = await listContactMessages({ onlyUnhandled: true }, db);

    expect(rows).toEqual([{ id: 'msg-1', handled: false }]);
    expect(db.query.mock.calls[0][0]).toContain('where handled = false');
    expect(db.query.mock.calls[0][0]).toContain('order by created_at desc');
  });

  it('lists contact messages by workflow status', async () => {
    const db = makeDb([{ id: 'msg-1', status: 'follow_up' }]);

    const rows = await listContactMessages({ status: 'follow_up' }, db);

    expect(rows).toEqual([{ id: 'msg-1', status: 'follow_up' }]);
    expect(db.query.mock.calls[0][0]).toContain('where status = $1');
    expect(db.query.mock.calls[0][1]).toEqual(['follow_up']);
  });

  it('updates and deletes contact messages by id', async () => {
    const db = makeDb();

    await setContactMessageHandled('msg-1', false, db);
    await deleteContactMessage('msg-1', db);

    expect(db.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('update contact_messages'),
      [false, 'open', 'msg-1']
    );
    expect(db.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('delete from contact_messages'),
      ['msg-1']
    );
  });

  it('updates contact message workflow status and handled flag', async () => {
    const db = makeDb();

    await setContactMessageStatus('msg-1', 'spam', db);

    expect(db.query).toHaveBeenCalledWith(expect.stringContaining('update contact_messages'), [
      'spam',
      true,
      'msg-1',
    ]);
  });

  it('returns dashboard message stats without querying removed tables', async () => {
    const db = makeDb([
      { key: 'messages_total', count: '5' },
      { key: 'messages_open', count: '1' },
    ]);

    const stats = await getAdminDashboardStats(db);

    expect(stats).toEqual({
      messagesTotal: 5,
      messagesOpen: 1,
    });
    expect(db.query.mock.calls[0][0]).not.toContain('from posts');
    expect(db.query.mock.calls[0][0]).not.toContain('from projects');
    expect(db.query.mock.calls[0][0]).toContain("from contact_messages where status = 'open'");
  });
});
