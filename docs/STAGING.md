# Staging test copy

A private copy of HBI Hub on the Hostinger server, for trying every side from a
phone with the one-click fake test accounts. It is **separate from the live app**:
its own test Supabase project, its own passcode, fake data only.

- Live app: Vercel (real Supabase project). `STAGING_TEST_MODE` is never set there.
- Test copy: Docker on the server, `STAGING_TEST_MODE=true`, behind a passcode.

## `.env.staging` (on the server only, never committed)
```
NEXT_PUBLIC_SUPABASE_URL=            # from the TEST Supabase project
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
SUPABASE_DB_PASSWORD=
SUPABASE_DB_HOST=                    # pooler host, only if the default address can't be reached from the server
APP_URL=https://hub.srv1496218.hstgr.cloud
TEST_USER_PASSWORD=                  # any long made-up password; used by the one-click test sign-in
STAGING_PASSCODE=                    # the shared passcode that opens the site
```
Never put real Stripe, Resend or Maps keys here. Stripe test keys only, if at all.

## Commands (run on the server in the repo folder)
```
sh scripts/staging-setup.sh                                                        # tables + fake accounts
docker compose --env-file .env.staging -f docker-compose.staging.yml up -d --build  # start / update
```
Update after a code change: `git pull`, then run the second command again.
