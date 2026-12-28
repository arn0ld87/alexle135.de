// posts.author_id muss die Text-IDs von Better Auth aufnehmen (0007_posts_author_id_text.sql).
// Läuft gegen die Wegwerf-Datenbank aus global-setup.ts, ohne Mocks.
import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { APIContext } from 'astro';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../../../scripts/run-postgres-migrations.mjs';
import { POST } from '../../pages/api/admin/posts';
import { INTEGRATION_ADMIN_EMAIL } from './fixtures';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../db/migrations');
const SLUG = 'integration-author-id';
const SCHEMA = 'author_id_upgrade';
const LEGACY_AUTHOR = '3f2b8c1e-5d47-4a90-8f6b-1c2d3e4f5a6b';
const TEXT_AUTHOR = 'kX9vQ2mZr7TpLw4NsB8cYd1FgHj5RaEu';

const columnType = `select data_type from information_schema.columns
  where table_schema = $1 and table_name = 'posts' and column_name = 'author_id'`;

describe('posts.author_id mit Better-Auth-IDs', () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  let previousDir: string;

  beforeAll(async () => {
    // Stand des vorigen Images: alle Migrationen vor 0007.
    previousDir = await mkdtemp(path.join(tmpdir(), 'migrations-vor-0007-'));
    for (const file of await readdir(MIGRATIONS_DIR)) {
      if (/^000[1-6]_/.test(file)) {
        await copyFile(path.join(MIGRATIONS_DIR, file), path.join(previousDir, file));
      }
    }
    await pool.query('delete from posts where slug = $1', [SLUG]);
    await pool.query(`drop schema if exists ${SCHEMA} cascade`);
  });

  afterAll(async () => {
    await pool.query('delete from posts where slug = $1', [SLUG]);
    await pool.query(`drop schema if exists ${SCHEMA} cascade`);
    await pool.end();
    await rm(previousDir, { recursive: true, force: true });
  });

  it('POST /api/admin/posts legt einen Beitrag mit der echten Admin-ID an', async () => {
    const admin = await pool.query<{ id: string }>('select id from "user" where email = $1', [
      INTEGRATION_ADMIN_EMAIL,
    ]);
    const userId = admin.rows[0]!.id;

    const response = await POST({
      request: new Request('https://alex-schneider.dev/api/admin/posts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Testbeitrag', slug: SLUG }),
      }),
      locals: { user: { id: userId } },
    } as unknown as APIContext);

    expect(response.status).toBe(200);
    const saved = await pool.query('select author_id, tags from posts where slug = $1', [SLUG]);
    expect(saved.rows).toEqual([{ author_id: userId, tags: [] }]);
  });

  it('aktualisiert Altbestand, ist wiederholbar und verträgt den Rollback aufs alte Image', async () => {
    const client = await pool.connect();
    const migrate = (migrationsDir: string) =>
      runMigrations({ client, migrationsDir, log: () => {} });
    try {
      await client.query(`create schema ${SCHEMA}`);
      await client.query(`set search_path to ${SCHEMA}`);

      await migrate(previousDir);
      expect((await client.query(columnType, [SCHEMA])).rows).toEqual([{ data_type: 'uuid' }]);
      await client.query(
        `insert into posts (slug, title, author_id) values ('alt', 'Alt', $1), ('leer', 'Leer', null)`,
        [LEGACY_AUTHOR]
      );

      await migrate(MIGRATIONS_DIR);
      expect((await client.query(columnType, [SCHEMA])).rows).toEqual([{ data_type: 'text' }]);

      // SQL selbst ist idempotent, nicht nur über schema_migrations übersprungen.
      await client.query(`delete from schema_migrations where filename like '0007_%'`);
      await migrate(MIGRATIONS_DIR);

      // Rollback: Das alte Image kennt 0007 nicht, startet und schreibt weiter.
      await migrate(previousDir);
      await client.query(`insert into posts (slug, title, author_id) values ('neu', 'Neu', $1)`, [
        TEXT_AUTHOR,
      ]);

      const rows = await client.query('select slug, author_id from posts order by slug');
      expect(rows.rows).toEqual([
        { slug: 'alt', author_id: LEGACY_AUTHOR },
        { slug: 'leer', author_id: null },
        { slug: 'neu', author_id: TEXT_AUTHOR },
      ]);
      const index = await client.query(
        `select 1 from pg_indexes where schemaname = $1 and indexname = 'posts_author_id_idx'`,
        [SCHEMA]
      );
      expect(index.rowCount).toBe(1);
    } finally {
      await client.query('reset search_path');
      client.release();
    }
  });
});
