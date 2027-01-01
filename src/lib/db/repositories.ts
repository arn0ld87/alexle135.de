import { getDb, type Queryable } from './client';

export type { Queryable } from './client';

export type ContactMessageInput = {
  name: string;
  email: string;
  message: string;
  ip_hash: string | null;
  user_agent: string | null;
};

export type ContactMessageStatus = 'open' | 'answered' | 'spam' | 'follow_up';

export type ContactMessageRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  handled: boolean;
  status: ContactMessageStatus;
  created_at: string;
  user_agent: string | null;
};

export type AdminDashboardStats = {
  messagesTotal: number;
  messagesOpen: number;
};

async function db(client?: Queryable): Promise<Queryable> {
  return client ?? getDb();
}

export async function createContactMessage(
  input: ContactMessageInput,
  client?: Queryable
): Promise<void> {
  const database = await db(client);
  await database.query(
    `insert into contact_messages (name, email, message, ip_hash, user_agent)
     values ($1, $2, $3, $4, $5)`,
    [input.name, input.email, input.message, input.ip_hash, input.user_agent]
  );
}

export async function listContactMessages(
  options: { onlyUnhandled?: boolean; status?: ContactMessageStatus } = {},
  client?: Queryable
): Promise<ContactMessageRow[]> {
  const database = await db(client);
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (options.status) {
    values.push(options.status);
    conditions.push(`status = $${values.length}`);
  } else if (options.onlyUnhandled) {
    conditions.push('handled = false');
  }

  const where = conditions.length > 0 ? `where ${conditions.join(' and ')}` : '';
  const result = await database.query<ContactMessageRow>(
    `select * from contact_messages ${where} order by created_at desc limit 200`,
    values
  );
  return result.rows;
}

export async function setContactMessageHandled(
  id: string,
  handled = true,
  client?: Queryable
): Promise<void> {
  const database = await db(client);
  await database.query('update contact_messages set handled = $1, status = $2 where id = $3', [
    handled,
    handled ? 'answered' : 'open',
    id,
  ]);
}

export async function setContactMessageStatus(
  id: string,
  status: ContactMessageStatus,
  client?: Queryable
): Promise<void> {
  const database = await db(client);
  await database.query('update contact_messages set status = $1, handled = $2 where id = $3', [
    status,
    status !== 'open',
    id,
  ]);
}

export async function deleteContactMessage(id: string, client?: Queryable): Promise<void> {
  const database = await db(client);
  await database.query('delete from contact_messages where id = $1', [id]);
}

export async function getAdminDashboardStats(client?: Queryable): Promise<AdminDashboardStats> {
  const database = await db(client);
  const result = await database.query<{ key: string; count: string | number }>(`
    select 'messages_total' as key, count(*) as count from contact_messages
    union all
    select 'messages_open' as key, count(*) as count from contact_messages where status = 'open'
  `);
  const counts = new Map(result.rows.map((row) => [row.key, Number(row.count)]));
  return {
    messagesTotal: counts.get('messages_total') ?? 0,
    messagesOpen: counts.get('messages_open') ?? 0,
  };
}
