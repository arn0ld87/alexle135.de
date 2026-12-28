// Beitragsformular: Speichern darf Felder ohne Eingabefeld (Tags) nicht überschreiben.
import { expect, test } from '@playwright/test';
import pg from 'pg';
import { loginAdminApi } from './helpers/adminAuth';

const SLUG = 'e2e-tags-bleiben';

test.describe('Admin-Beitragsformular', () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });

  const cleanup = () => pool.query('delete from posts where slug = $1', [SLUG]);
  test.beforeEach(cleanup);
  test.afterAll(async () => {
    await cleanup();
    await pool.end();
  });

  test('Speichern ändert den Titel und behält die vorhandenen Tags', async ({ page }) => {
    const created = await pool.query<{ id: string }>(
      `insert into posts (slug, title, summary, content, published, tags)
       values ($1, 'Vorher', 'Kurztext', 'Inhalt', true, $2) returning id`,
      [SLUG, ['linux', 'docker']]
    );
    await loginAdminApi(page.request);

    await page.goto(`/admin/posts/${created.rows[0]!.id}`);
    await page.locator('input[name="title"]').fill('Nachher');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/?$/);

    const saved = await pool.query(
      'select title, summary, content, published, tags from posts where slug = $1',
      [SLUG]
    );
    expect(saved.rows).toEqual([
      {
        title: 'Nachher',
        summary: 'Kurztext',
        content: 'Inhalt',
        published: true,
        tags: ['linux', 'docker'],
      },
    ]);
  });
});
