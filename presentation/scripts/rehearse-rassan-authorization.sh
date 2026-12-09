#!/usr/bin/env bash
set -euo pipefail

presentation_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$presentation_dir"

# This container is isolated and receives only the repository DDL and synthetic fixtures.
container_id="$(docker run --detach --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)"
trap 'docker rm -f -v "$container_id" >/dev/null' EXIT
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
