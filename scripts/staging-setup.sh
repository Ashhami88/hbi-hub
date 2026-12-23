#!/bin/sh
# One-time (safe to repeat) setup of the STAGING test database: creates the
# tables, then the fake test accounts. Run on the server from the repo folder:
#   sh scripts/staging-setup.sh
# Needs .env.staging (see docs/STAGING.md). Uses a throwaway Node container.
set -e
[ -f .env.staging ] || { echo "Missing .env.staging"; exit 1; }
# If SUPABASE_ACCESS_TOKEN is set (backup route, no database address needed) the
# tables are sent over HTTPS; otherwise the normal database push is used.
docker run --rm -v "$PWD":/app -w /app --env-file .env.staging -e SKIP_MIGRATIONS="$SKIP_MIGRATIONS" node:22 sh -c '
  npm ci --no-audit --no-fund
  if [ "$SKIP_MIGRATIONS" = "1" ]; then
    echo "Skipping tables (already built)."
  elif [ -n "$SUPABASE_ACCESS_TOKEN" ]; then
    PROJECT_REF=$(echo "$NEXT_PUBLIC_SUPABASE_URL" | sed -E "s#https://([^.]+)\..*#\1#") node scripts/staging-migrate.mjs
  else
    npm run db:push
  fi
  npm run seed'
