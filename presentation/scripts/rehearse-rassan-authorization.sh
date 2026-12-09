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
sql < tests/rassan-auth-legacy.sql
sql < supabase/migrations/20261209065354_rassan_membership_identity.sql
sql < tests/rassan-membership-identity.sql
printf '%s\n' 'Rassan membership authentication and identity assertions passed.'
