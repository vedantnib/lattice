#!/usr/bin/env bash
# Run by deploy.yml before `supabase db push`.
#
# The Supabase CLI keeps a list of applied migrations in supabase_migrations.schema_migrations.
# If Lattice's tables exist but that list doesn't, the schema was applied by hand (SQL Editor)
# and `db push` would try to create every table again. In that case stop, and print the one-time
# command that records the existing migrations as applied. See docs/DEPLOYMENT.md.
set -euo pipefail

: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL}"
cd "$(dirname "$0")/.."

state=$(psql "$SUPABASE_DB_URL" -X -tA -v ON_ERROR_STOP=1 -c "
  select (to_regclass('supabase_migrations.schema_migrations') is not null)::text
      || ',' ||
         (to_regclass('public.concept_progress') is not null)::text")

case "$state" in
  true,*)
    echo "Migration history found. db push will apply only the new migrations."
    ;;
  false,false)
    echo "Empty database. db push will apply every migration."
    ;;
  false,true)
    versions=$(ls supabase/migrations/*.sql | xargs -n1 basename | cut -d_ -f1 | tr '\n' ' ')
    echo "::error::This database already has Lattice's tables but no migration history, so db push would try to create them again."
    echo
    echo "Run this once from the repo on your computer, with the same connection string as the"
    echo "SUPABASE_DB_URL secret, listing only the migrations that are already in the database"
    echo "(all of them, if you ran every file in the SQL Editor):"
    echo
    echo "  npx supabase migration repair --status applied $versions--db-url \"<SUPABASE_DB_URL>\""
    echo
    echo "Then re-run this deploy."
    exit 1
    ;;
  *)
    echo "::error::Unexpected answer from the database: $state"
    exit 1
    ;;
esac
