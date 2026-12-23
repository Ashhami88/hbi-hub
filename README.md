# HBI Hub

The app for HBI Property Management: one hub for pros, owners, tenants, agents and the HBI team.

## Start here
- `CLAUDE.md`: project rules (read first)
- `docs/PRODUCT_SPEC.md`: what the app does
- `docs/BUILD_PLAN.md`: build order and progress
- `docs/ARCHITECTURE.md`: how the pieces fit
- `docs/DESIGN.md`: look and wording
- `docs/OPEN_QUESTIONS.md`: decisions still needed
- `prototype/`: the clickable design (visual reference, sample data only)

## Run it
Needs Node.js 24 or later.

```bash
npm install
npm run dev      # then open http://localhost:3000
npm test         # run the tests once
```

Secret keys go in `.env.local` (copy `.env.example`). Never commit real keys, real tenant, owner or bank details.

## Database (Supabase, test data only)
To put the Supabase keys in, run the app and open http://localhost:3000/setup: paste each value into its box and press Save (works only on your own computer). The database password goes after `SUPABASE_DB_PASSWORD=` in `.env.local`.

```bash
npm run db:push    # send the tables and access rules in supabase/migrations/
npm run seed       # create the fake test accounts and sample properties
npm run test:db    # prove each person only reaches their own data, and run the whole repair loop with fake money
npm run invite -- new.tenant@example.com tenant "Sam Sample"   # single-use invite link
```
The test accounts all use `TEST_USER_PASSWORD` from `.env.test.local` (made on this computer, never committed).

- `npm run demo:pro`: until the pro screens are built, does the test pro's part of every paid repair (accept, check in, photos, close) so you can try the owner's review.
- Sign-in page, development only: a dashed "This computer only" box signs in to each fake test account in one click (it reads the password from `.env.test.local`; it never shows in a production build). If it says the account didn't sign in, run `npm run seed` to reset the test accounts.
- Tenant side (Phase 5): sign in with **Test tenant**. Reports go to the HBI team first (**Test HBI team** → Jobs → Tenant reports). The emergency number and the Hemlane rent link live in `src/config/brand.ts`.
