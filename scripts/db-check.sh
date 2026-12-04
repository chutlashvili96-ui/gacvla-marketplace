#!/usr/bin/env bash
# Applies the shim + all migrations to a throw-away database and runs supabase/tests/*_checks.sql.
# Usage: DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres bash scripts/db-check.sh
# Needs a superuser connection and an EMPTY database (the shim creates roles and the auth/storage schemas).
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to an empty Postgres database}"
cd "$(dirname "$0")/.."
run() { echo "→ $1"; psql -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -f "$1" >/dev/null; }

run supabase/tests/supabase_shim.sql
for f in supabase/migrations/0001_*.sql supabase/migrations/0002_*.sql supabase/migrations/0003_*.sql; do run "$f"; done
run supabase/admin_tools.sql
for f in $(ls supabase/migrations/*.sql | grep -v -E '/000[1-3]_'); do run "$f"; done
for f in supabase/tests/*_checks.sql; do
  echo "→ $f"
  out=$(psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -f "$f" 2>&1) || { echo "$out"; exit 1; }
  echo "$out" | grep -E "checks passed" | head -1
done
echo "All database checks passed."
