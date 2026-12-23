#!/bin/sh
# One-time (safe to repeat) setup of the STAGING test database: creates the
# tables, then the fake test accounts. Run on the server from the repo folder:
#   sh scripts/staging-setup.sh
# Needs .env.staging (see docs/STAGING.md). Uses a throwaway Node container.
set -e
[ -f .env.staging ] || { echo "Missing .env.staging"; exit 1; }
docker run --rm -v "$PWD":/app -w /app --env-file .env.staging node:22 sh -c \
  'npm ci --no-audit --no-fund && npm run db:push && npm run seed'
