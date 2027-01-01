-- Entfernt die nicht mehr genutzten Admin-Tabellen posts und projects samt
-- Triggern, Indizes und der ausschließlich dafür angelegten Funktion
-- set_updated_at() (Issue #140). Öffentliche Inhalte kommen aus den Markdown-
-- Content-Collections.
--
-- ACHTUNG — nicht rückwärtskompatibel (kein Expand/Contract): Das Löschen von
-- posts und projects ist irreversibel. Ein Rollback auf ein älteres
-- Container-Image schlägt auf /admin/dashboard mit
-- 'relation "posts" does not exist' fehl. Vor dem Prod-Deploy Backup prüfen
-- und bestätigen, dass keine Daten in posts oder projects benötigt werden.
--
-- Idempotent auch bei erneuter Ausführung ohne schema_migrations. Ohne
-- CASCADE, damit unerwartete Abhängigkeiten laut fehlschlagen. PostgreSQL
-- entfernt zugehörige Trigger und Indizes automatisch mit den Tabellen.
drop table if exists posts;
drop table if exists projects;
drop function if exists set_updated_at();
