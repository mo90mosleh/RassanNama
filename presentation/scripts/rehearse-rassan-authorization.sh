#!/usr/bin/env bash
set -euo pipefail

presentation_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$presentation_dir"

# This container is isolated and receives only the repository DDL and synthetic fixtures.
container_id="$(docker run --detach --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)"
restore_files=''
cleanup() {
  docker rm -f -v "$container_id" >/dev/null
  if [[ -n "$restore_files" ]]; then
    rm -f -- "$restore_files/candidate.dump" "$restore_files/before" "$restore_files/after"
    rmdir -- "$restore_files"
  fi
}
trap cleanup EXIT
for attempt in {1..60}; do
  if docker exec "$container_id" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$container_id" pg_isready -h 127.0.0.1 -U postgres

sql() {
  docker exec -i "$container_id" psql -X -q -v ON_ERROR_STOP=1 -U postgres "$@"
}

sql < tests/rassan-auth-bootstrap.sql
sql < schema.sql
sql < security.sql
sql < tests/rassan-auth-legacy.sql
sql < supabase/migrations/20261209065354_rassan_membership_identity.sql
sql < tests/rassan-membership-identity.sql
printf '%s\n' 'Rassan membership authentication and identity assertions passed.'
sql < portal/kpi-org-links.sql
sql < tests/rassan-scope-legacy.sql
sql < supabase/migrations/20261209065601_rassan_organizational_scope.sql
sql < tests/rassan-organizational-scope.sql
printf '%s\n' 'Rassan organizational read, write and position scope assertions passed.'
sql < supabase/migrations/20261209070017_rassan_username_rate_limit.sql
sql < tests/rassan-username-rate-limit.sql
printf '%s\n' 'Rassan username sign-in rate limit assertions passed.'
sql < supabase/migrations/20261209070212_rassan_okr_report_scope.sql
sql < tests/rassan-okr-report-scope.sql
printf '%s\n' 'Rassan relational OKR and Power BI scope assertions passed.'
sql < supabase/migrations/20261209070423_rassan_transactional_okr.sql
sql < tests/rassan-transactional-okr.sql
printf '%s\n' 'Rassan transaction, revision and check-in preservation assertions passed.'
sql < supabase/migrations/20261209070850_rassan_account_access_lifecycle.sql
sql < tests/rassan-account-access.sql
printf '%s\n' 'Rassan administrator-only account access lifecycle assertions passed.'
sql < supabase/migrations/20261209071305_rassan_kpi_persistence.sql
sql < tests/rassan-kpi-persistence.sql
printf '%s\n' 'Rassan KPI legacy history, author reference and replay assertions passed.'
sql < supabase/migrations/20261209072725_rassan_password_session_cutoff.sql
sql < tests/rassan-password-session-cutoff.sql
printf '%s\n' 'Rassan password-change session isolation assertions passed.'
sql < supabase/migrations/20261209073000_rassan_mail_settings.sql
sql < tests/rassan-mail-privileges.sql
printf '%s\n' 'Rassan SMTP credential isolation and activation assertions passed.'


sql < supabase/migrations/20261209073726_rassan_position_access_administration.sql
sql < tests/rassan-position-access-administration.sql
printf '%s\n' 'Rassan position scope and personal administrator delegation assertions passed.'

sql < supabase/migrations/20261209113957_rassan_apqc_classifications.sql
sql < tests/rassan-apqc-classifications.sql
printf '%s\n' 'Rassan APQC, RACI and DOA role assertions passed.'

sql < supabase/migrations/20261209114156_rassan_verified_account_enrollment.sql
sql < tests/rassan-verified-account-enrollment.sql
printf '%s\n' 'Rassan verified enrollment and administrator identity assertions passed.'

sql < supabase/migrations/20261209114224_rassan_recovery_identity.sql
sql < supabase/migrations/20261209114321_rassan_recovery_redemption.sql
sql < tests/rassan-recovery-identity.sql
printf '%s\n' 'Rassan recovery identity, alias isolation and delivery limit assertions passed.'

sql < supabase/migrations/20261209114411_rassan_namasaz_kpi_create.sql
sql < tests/rassan-namasaz-kpi-create.sql
printf '%s\n' 'Rassan Namasaz KPI ownership, authorization and replay assertions passed.'

sql < supabase/migrations/20261209200153_rassan_namasaz_performance_receipts.sql
sql < tests/rassan-namasaz-performance.sql
printf '%s\n' 'Namasaz performance receipts, authorized inverse, conflicts and history protection passed.'
sql < supabase/rollbacks/20261209200153_rassan_namasaz_performance_receipts.sql
sql < supabase/migrations/20261209200153_rassan_namasaz_performance_receipts.sql
sql < tests/rassan-namasaz-performance.sql
printf '%s\n' 'Additive Namasaz migration down/up preserved the original schema and records.'

sql < supabase/migrations/20261209201458_rassan_hierarchy_integrity.sql
sql < tests/rassan-hierarchy-integrity.sql
sql < supabase/migrations/20261209201458_rassan_hierarchy_integrity.sql
sql < supabase/migrations/20261209202238_rassan_session_revalidation.sql
sql < tests/rassan-session-revalidation.sql

printf '%s\n' 'Organization, position and process ancestry cycles rejected without changing existing IDs.'

if [[ "${1:-}" == "--restore" ]]; then
  umask 077
  restore_files="$(mktemp -d)"
  sql < tests/rassan-candidate-restore-fixtures.sql
  sql -c 'CREATE DATABASE restored_candidate'

  fingerprint() {
    sql -At -d "$1" <<'SQL'
SET TIME ZONE 'UTC';
SELECT format(
  'SELECT %L, count(*), encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r))::text, %L), %L)), %L) FROM %I.%I r',
  n.nspname || '.' || c.relname, '[]', 'UTF8', 'hex', n.nspname, c.relname
)
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('auth','portal_auth','public') AND c.relkind='r'
ORDER BY n.nspname,c.relname
\gexec
SELECT schemaname,tablename,policyname,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname IN ('auth','portal_auth','public')
ORDER BY schemaname,tablename,policyname;
SQL
  }

  fingerprint postgres > "$restore_files/before"
  docker exec "$container_id" pg_dump -Fc -U postgres postgres > "$restore_files/candidate.dump"
  docker exec -i "$container_id" pg_restore --exit-on-error --single-transaction -U postgres -d restored_candidate < "$restore_files/candidate.dump"
  fingerprint restored_candidate > "$restore_files/after"
  diff -u "$restore_files/before" "$restore_files/after"

  sql -d restored_candidate <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","session_id":"30000000-0000-4000-8000-000000000002"}',true);
DO $$
DECLARE
  org constant uuid := '10000000-0000-4000-8000-000000000000';
  affected integer;
BEGIN
  IF public.rassan_session_scope(org)->>'role' IS DISTINCT FROM 'VIEWER' OR portal_auth.member_role(org) IS DISTINCT FROM 'VIEWER'
    OR jsonb_array_length(public.rassan_okr_portfolio(org)->'portfolio'->'checkins')<>1
    OR (SELECT count(*) FROM public.rassan_kpi_series(org))<>2
  THEN RAISE EXCEPTION 'Restored Viewer scope, KPI revisions or OKR history differs'; END IF;
  UPDATE public.kpis SET name='unauthorized';
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'Restored policies allow Viewer mutation'; END IF;
END;
$$;
ROLLBACK;
SQL
  printf '%s\n' 'Candidate restore verified with synthetic row fingerprints, policies and Viewer access.'

  # Rehearse the additive 1.1 migration only in the same disposable fixture.
  sql < supabase/migrations/20261214234427_rassan_kpi_scoped_storage_v110.sql
  fingerprint postgres > "$restore_files/after"
  diff -u "$restore_files/before" "$restore_files/after"
  sql < tests/rassan-kpi-v110.sql
  printf '%s\n' 'Rassan KPI 1.1: previous rows and policies unchanged; scoped targets, writes, privacy and rollback checked.'
fi
