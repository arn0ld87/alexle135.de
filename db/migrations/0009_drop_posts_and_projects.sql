-- Entfernt die nicht mehr genutzten Admin-Tabellen posts und projects samt
-- Triggern, Indizes und der ausschließlich dafür angelegten Funktion
-- set_updated_at() (Issue #140). Öffentliche Inhalte kommen aus den Markdown-
-- Content-Collections.
--
-- Idempotent auch bei erneuter Ausführung ohne schema_migrations und unabhängig
-- vom gesetzten search_path (unqualifiziertes to_regclass()). Ohne CASCADE,
-- damit unerwartete Abhängigkeiten laut fehlschlagen.
do $$
begin
  if to_regclass('posts') is not null then
    drop trigger if exists posts_set_updated_at on posts;
  end if;
  if to_regclass('projects') is not null then
    drop trigger if exists projects_set_updated_at on projects;
  end if;
end;
$$;

drop table if exists posts;
drop table if exists projects;
drop function if exists set_updated_at();
