#!/usr/bin/env bash
set -euo pipefail
umask 077

presentation_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
scratch_dir="$(mktemp -d)"
container_id=''
cleanup() {
  if [[ -n "$container_id" ]]; then
    docker rm -f -v "$container_id" >/dev/null
  fi
  rm -f -- "$scratch_dir/baseline.dump" "$scratch_dir/before" "$scratch_dir/after"
  rmdir -- "$scratch_dir"
}
trap cleanup EXIT

# This cluster has no external network interface or published port and holds synthetic data only.
container_id="$(docker run --detach --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)"
for attempt in {1..60}; do
  if docker exec "$container_id" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$container_id" pg_isready -h 127.0.0.1 -U postgres

sql() {
  docker exec -i "$container_id" psql -X -v ON_ERROR_STOP=1 -U postgres "$@"
}

sql -d postgres <<'SQL'
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE DATABASE baseline;
CREATE DATABASE restored;
SQL

sql -d baseline < "$presentation_dir/schema.sql"
sql -d baseline < "$presentation_dir/security.sql"

# The Auth table below models only the identity reference needed to test restoration.
# It does not simulate Supabase authentication or the hosted authorization policies.
sql -d baseline <<'SQL'
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.portal_memberships (
  organization_id uuid REFERENCES public.organizations(id),
  user_id uuid REFERENCES auth.users(id),
  role user_role NOT NULL,
  PRIMARY KEY (organization_id, user_id)
);

INSERT INTO public.organizations (name) VALUES ('Synthetic organization') RETURNING id AS org_id \gset
INSERT INTO auth.users (id) VALUES (gen_random_uuid()) RETURNING id AS auth_id \gset
INSERT INTO public.portal_memberships VALUES (:'org_id', :'auth_id', 'ADMIN');
INSERT INTO public.users (organization_id, username, display_name, password_hash, role)
  VALUES (:'org_id', 'fixture-admin', 'Fixture administrator', 'synthetic-unusable', 'ADMIN')
  RETURNING id AS user_id \gset
INSERT INTO public.org_units (organization_id, name)
  VALUES (:'org_id', 'Quality') RETURNING id AS unit_id \gset
INSERT INTO public.positions (organization_id, org_unit_id, title)
  VALUES (:'org_id', :'unit_id', 'Lead') RETURNING id AS lead_id \gset
INSERT INTO public.positions (organization_id, org_unit_id, title, reports_to_position_id)
  VALUES (:'org_id', :'unit_id', 'Analyst', :'lead_id') RETURNING id AS position_id \gset
INSERT INTO public.persons (organization_id, display_name, extension)
  VALUES (:'org_id', 'Fixture person', '123') RETURNING id AS person_id \gset
INSERT INTO public.assignments (organization_id, person_id, position_id)
  VALUES (:'org_id', :'person_id', :'lead_id'), (:'org_id', :'person_id', :'position_id');
INSERT INTO public.process_nodes (organization_id, kind, name, owner_org_unit_id)
  VALUES (:'org_id', 'GROUP', 'Quality group', :'unit_id') RETURNING id AS group_id \gset
INSERT INTO public.process_nodes (organization_id, parent_id, kind, code, name)
  VALUES (:'org_id', :'group_id', 'PROCESS', 'SYN-1', 'Fixture process')
  RETURNING id AS process_id \gset
INSERT INTO public.process_profiles (organization_id, process_id, objective)
  VALUES (:'org_id', :'process_id', 'هدف آزمایشی');
INSERT INTO public.raci_rows (organization_id, process_id, activity_label, role_label_or_position_id, raci_type)
  VALUES (:'org_id', :'process_id', 'Fixture activity', :'position_id', 'R');
INSERT INTO public.authority_rows (organization_id, process_id, decision_subject, role_label_or_position_id)
  VALUES (:'org_id', :'process_id', 'Fixture decision', :'lead_id');
INSERT INTO public.documents (organization_id, process_id, title, doc_type, external_url, uploaded_by)
  VALUES (:'org_id', :'process_id', 'Fixture PDF', 'PDF', 'https://example.invalid/fixture.pdf', :'user_id');
INSERT INTO public.kpis (organization_id, code, name, owner_person_id, target_value)
  VALUES (:'org_id', 'SYN-KPI', 'Fixture KPI', :'person_id', 90) RETURNING id AS kpi_id \gset
INSERT INTO public.process_kpis (organization_id, process_id, kpi_id)
  VALUES (:'org_id', :'process_id', :'kpi_id');
INSERT INTO public.kpi_measurements (organization_id, kpi_id, period_start, period_end, actual_value, recorded_by)
  VALUES (:'org_id', :'kpi_id', '2025-01-01', '2025-01-31', 88.5, :'user_id');
SQL

fingerprint() {
  sql -At -d "$1" <<'SQL'
SET TIME ZONE 'UTC';
SELECT format(
  'SELECT %L, count(*), encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r))::text, %L), %L)), %L) FROM %I.%I AS r',
  n.nspname || '.' || c.relname, '[]', 'UTF8', 'hex', n.nspname, c.relname
)
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname IN ('auth', 'public') AND c.relkind = 'r'
ORDER BY n.nspname, c.relname
\gexec
SQL
}

fingerprint baseline > "$scratch_dir/before"
docker exec "$container_id" pg_dump -Fc -U postgres baseline > "$scratch_dir/baseline.dump"
docker exec -i "$container_id" pg_restore --exit-on-error --single-transaction -U postgres -d restored < "$scratch_dir/baseline.dump"
fingerprint restored > "$scratch_dir/after"
diff -u "$scratch_dir/before" "$scratch_dir/after"
printf '%s\n' 'Restore verified: synthetic table counts, identity references and row contents match.'
