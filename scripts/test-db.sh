#!/usr/bin/env bash
# Applies every migration to an empty Postgres and runs the database tests in supabase/tests.
# Used by CI; also runs locally against a throwaway database:
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres scripts/test-db.sh
# Never point this at your real Supabase project: it creates test users and a fake auth schema.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to a throwaway Postgres database}"
cd "$(dirname "$0")/.."

run() { psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

echo "== Setting up test auth schema and helpers"
run -f supabase/tests/00_setup.sql

echo "== Applying migrations"
for f in supabase/migrations/*.sql; do
  echo "   $f"
  run -f "$f"
done

echo "== Re-applying the seed (it must be safe to run twice)"
run -f "$(ls supabase/migrations/*seed*.sql | head -1)"

# Supabase grants these on new tables by default; row-level security does the restricting.
run -c "grant usage on schema public to anon, authenticated;
        grant all on all tables in schema public to anon, authenticated;
        grant usage, select on all sequences in schema public to anon, authenticated;"

status=0
for f in supabase/tests/[0-9]*.sql; do
  [ "$(basename "$f")" = "00_setup.sql" ] && continue
  echo "== $f"
  set +e
  out=$(run -f "$f" 2>&1)
  code=$?
  set -e
  # Show each assertion ("ok - ...") and any error; hide query result rows.
  printf '%s\n' "$out" | sed -n 's/^.*NOTICE:  /   /p; s/^.*ERROR:  /   ERROR: /p'
  [ $code -eq 0 ] || status=1
done

if [ $status -ne 0 ]; then echo "Database tests FAILED"; exit 1; fi
echo "All database tests passed"
