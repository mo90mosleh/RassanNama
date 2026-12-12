"""Emit an atomic initialization script for a NEW, empty staging database."""
from pathlib import Path
import hashlib
import re

product = Path(__file__).resolve().parents[2] / "presentation"
print("""BEGIN;
CREATE SCHEMA rassan_init;
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations(version text primary key, statements text[], name text);
CREATE TABLE rassan_init.history(name text primary key);
DO $$ BEGIN
 IF EXISTS (SELECT FROM supabase_migrations.schema_migrations) OR EXISTS (SELECT FROM auth.users) OR EXISTS (
 SELECT FROM pg_tables WHERE schemaname = 'public'
 ) THEN RAISE EXCEPTION 'A fresh database is required'; END IF;
END $$;""")
def include(path, transform=None):
    sql = (product / path).read_text()
    if transform:
        sql = transform(sql)
    sql = re.sub(r"(?im)^(?:begin|commit);\s*$", "", sql)
    print(sql)
    print(f"INSERT INTO rassan_init.history VALUES ('{path}');")

for path in ["schema.sql","security.sql","portal/schema-update.sql","portal/pages-auth.sql",
             "portal/pages-public-positions.sql","portal/pages-person-contacts.sql","portal/pages-training-videos.sql",
             "portal/process-relations-editor.sql","portal/kpi-org-links.sql"]:
    include(path)
# This dependency's only checked-in definition is in the approved SQL test bootstrap.
print("""CREATE TABLE public.nama_demo_snapshot(id integer primary key,data jsonb);
ALTER TABLE public.nama_demo_snapshot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nama_demo_snapshot FROM PUBLIC,anon,authenticated;""")

def omit_sample_initialization(sql):
    marker = "insert into public.nama_demo_okr (id, portfolio, initial_portfolio)"
    position = "insert into public.nama_demo_position_access (position_id, all_current_goals)"
    if marker in sql or position in sql:
        expected = {"730cbfbf37ca54bbc3aa8816eacffd15f9f24a4c7736ba5cc84a025c5e7cdce0",
                    "bc4d62d3890afc1a3890829b9e74e82d26588af1241bac97572e7ab8102fda0c"}
        if hashlib.sha256(sql.encode()).hexdigest() not in expected:
            raise ValueError("Upstream seed migration changed; review its initialization statements")
        start = sql.index(marker if marker in sql else position)
        assert sql[start:].strip().endswith("commit;")
        return sql[:start]
    return sql

for migration in sorted((product / "supabase/migrations").glob("*.sql")):
    include(migration.relative_to(product), omit_sample_initialization)
    version, name = migration.stem.split("_",1)
    if not version.isdigit() or not re.fullmatch(r"[a-z0-9_]+",name):
        raise ValueError("Invalid migration filename")
    print(f"INSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('{version}','{name}');")
print("""-- Empty, schema-valid OKR singleton required by the product's UPDATE workflow.
INSERT INTO public.nama_demo_okr(id,portfolio,initial_portfolio)
SELECT 1, empty, empty FROM (SELECT '{"cycles":[],"objectives":[],"keyResults":[],"checkins":[],"pillars":[]}'::jsonb AS empty) s;
-- Legacy presentation policies include anonymous reads and token-based writes.
-- Restrictive policies fence relational data until private staging approves membership.
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND
  tablename NOT LIKE 'nama_demo_%' AND tablename <> 'namayar_demo_quota' LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t.tablename);
  EXECUTE format('CREATE POLICY customer_staging_fence ON public.%I AS RESTRICTIVE FOR ALL TO anon,authenticated USING(false) WITH CHECK(false)',t.tablename);
 END LOOP;
END $$;
COMMIT;""")
