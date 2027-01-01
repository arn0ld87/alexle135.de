// 0009_drop_posts_and_projects.sql entfernt posts, projects, ihre Trigger und
// set_updated_at() im Upgrade von 0001–0008, ist idempotent und lässt
// contact_messages sowie rate_limit_hits unberührt.
// Läuft gegen die Wegwerf-Datenbank aus global-setup.ts, ohne Mocks.
import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../../../scripts/run-postgres-migrations.mjs';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../db/migrations');
const SCHEMA = 'drop_posts_projects_upgrade';

describe('0009_drop_posts_and_projects Migration', () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  let previousDir: string;

  beforeAll(async () => {
    previousDir = await mkdtemp(path.join(tmpdir(), 'migrations-vor-0009-'));
    for (const file of await readdir(MIGRATIONS_DIR)) {
      if (/^000[1-8]_/.test(file)) {
        await copyFile(path.join(MIGRATIONS_DIR, file), path.join(previousDir, file));
      }
    }
    await pool.query(`drop schema if exists ${SCHEMA} cascade`);
  });

  afterAll(async () => {
    await pool.query(`drop schema if exists ${SCHEMA} cascade`);
    await pool.end();
    await rm(previousDir, { recursive: true, force: true });
  });

  it('aktualisiert 0001–0008 idempotent und lässt contact_messages und rate_limit_hits intakt', async () => {
    const client = await pool.connect();
    const migrate = (migrationsDir: string) =>
      runMigrations({ client, migrationsDir, log: () => {} });

    try {
      await client.query(`create schema ${SCHEMA}`);
      await client.query(`set search_path to ${SCHEMA}`);

      await migrate(previousDir);
      await client.query(`insert into posts (slug, title) values ('alt-post', 'Alt-Beitrag')`);
      await client.query(
        `insert into projects (slug, title) values ('alt-projekt', 'Alt-Projekt')`
      );
      await client.query(
        `insert into contact_messages (name, email, message, ip_hash, user_agent)
         values ($1, $2, $3, $4, $5)`,
        ['Ada', 'ada@example.com', 'Testnachricht vor Migration 0009.', 'hash-0009', 'Vitest']
      );

      await migrate(MIGRATIONS_DIR);

      // SQL selbst ist idempotent, nicht nur über schema_migrations übersprungen.
      await client.query(`delete from schema_migrations where filename like '0009_%'`);
      await migrate(MIGRATIONS_DIR);

      const tables = await client.query<{ tablename: string }>(
        `select tablename
         from pg_tables
         where schemaname = $1 and tablename = any($2::text[])`,
        [SCHEMA, ['posts', 'projects', 'contact_messages', 'rate_limit_hits']]
      );
      expect(tables.rows.map((row) => row.tablename).sort()).toEqual([
        'contact_messages',
        'rate_limit_hits',
      ]);

      const triggers = await client.query<{ tgname: string }>(
        `select t.tgname
         from pg_trigger t
         join pg_class c on c.oid = t.tgrelid
         join pg_namespace n on n.oid = c.relnamespace
         where not t.tgisinternal
           and n.nspname = $1
           and t.tgname = any($2::text[])`,
        [SCHEMA, ['posts_set_updated_at', 'projects_set_updated_at']]
      );
      expect(triggers.rows).toEqual([]);

      const functions = await client.query<{ proname: string }>(
        `select p.proname
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = $1 and p.proname = 'set_updated_at'`,
        [SCHEMA]
      );
      expect(functions.rows).toEqual([]);

      const messages = await client.query<{
        name: string;
        email: string;
        message: string;
        status: string;
      }>('select name, email, message, status from contact_messages');
      expect(messages.rows).toEqual([
        {
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Testnachricht vor Migration 0009.',
          status: 'open',
        },
      ]);
    } finally {
      await client.query('reset search_path');
      client.release();
    }
  });
});
