import pg from 'pg';

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL fehlt. PostgreSQL-Schema kann nicht geprüft werden.');
}

const expectedTables = ['contact_messages', 'rate_limit_hits', 'schema_migrations'];
const removedTables = ['posts', 'projects'];

const pool = new Pool({ connectionString, max: 1 });

try {
  const tables = await pool.query(
    `select tablename
     from pg_tables
     where schemaname = 'public' and tablename = any($1::text[])`,
    [expectedTables]
  );
  const actualTables = new Set(tables.rows.map((row) => row.tablename));
  const missingTables = expectedTables.filter((table) => !actualTables.has(table));
  if (missingTables.length > 0) {
    throw new Error(`Fehlende Tabellen: ${missingTables.join(', ')}`);
  }

  const leftover = await pool.query(
    `select tablename
     from pg_tables
     where schemaname = 'public' and tablename = any($1::text[])`,
    [removedTables]
  );
  if (leftover.rows.length > 0) {
    throw new Error(
      `Unerwartete Alt-Tabellen: ${leftover.rows.map((row) => row.tablename).join(', ')}`
    );
  }

  const leftoverFunctions = await pool.query(
    `select p.proname
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'set_updated_at'`
  );
  if (leftoverFunctions.rows.length > 0) {
    throw new Error('Unerwartete Alt-Funktion: set_updated_at');
  }

  const migrations = await pool.query('select count(*)::text as count from schema_migrations');
  if (Number(migrations.rows[0]?.count ?? 0) < 3) {
    throw new Error('Nicht alle Basismigrationen wurden registriert.');
  }

  console.log('PostgreSQL schema verification passed.');
} finally {
  await pool.end();
}
