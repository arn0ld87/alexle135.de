-- Better Auth vergibt Text-IDs ("user".id ist text, siehe 0004_better_auth.sql).
-- posts.author_id stammt aus der Supabase-Zeit und war uuid: Jeder neue Beitrag
-- scheiterte mit "invalid input syntax for type uuid".
--
-- Vorhandene UUIDs bleiben als Text erhalten, posts_author_id_idx baut PostgreSQL
-- selbst um. Wiederholbar: text nach text ändert nichts. Das vorige Image läuft
-- mit der Textspalte weiter, ein Rollback braucht keine Rückmigration.
alter table posts
  alter column author_id type text using author_id::text;
