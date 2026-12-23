# Phase 8 Step B: security review report

Date: 2026-12-17. Fake data and test money only. Stripe gets its own short review after Phase 3 (Decision A).

## In one line
No way was found for one person to see or change another person's data. Seven things were fixed. A few settings are still needed before launch.

## What was checked

**Database locks**
- All 29 tables have their row lock on.
- Signed out, every table and action answers "no", and nothing can be written.
- The only direct write a signed-in person has is changing their own name. Everything else goes through checked actions.
- Every one of the 98 database actions checks who is asking. The internal helpers, such as the money-log writer, refuse anyone who calls them directly (tried live as a tenant and signed out).

**Who sees what (automated tests)**
- Owner A vs owner B, tenant vs tenant, pro vs pro, agent vs agent, and the four team roles (Admin, Operations, Leasing, Bookkeeper).
- 116 database tests, plus 44 quick tests.

**Photos**
- Both photo folders are private and capped at 10 MB, and they take only JPG, PNG, WebP and HEIC.
- Photos open through links that stop working after 1 hour.
- Only the job's own pro (after check-in), the job's owner (for a problem report), or the tenant who sent a report can add photos.

**Sign-in**
- Passwords need at least 10 characters.
- Invite and reset links are one-time codes that expire, and they can't send people to an outside site.
- Signing out ends the session.
- The test sign-in buttons work only on this computer.

**Money**
- The database refuses any job whose total isn't the pro's price plus HBI's fee. The fee is always worked out in the database, never on a screen.
- The money log and activity log can't be edited or deleted, not even with the server key.
- Screens only send amounts a person chooses (a named price, a quote, rent, a showing fee), and each is checked against its rules.

**The website**
- No secret keys reach the browser.
- `npm audit` found 0 known security holes in the add-ons.

## What was found and fixed
1. **Photos:** the type check trusted the browser's label, so a renamed file could pass. The server now also reads the file's first bytes and accepts only real pictures (`src/lib/photo-check.ts`, with tests).
2. **`/setup` page:** saving was already blocked on the live site, but the page still showed. It now doesn't exist there.
3. **Reset link:** its return address came from the browser's request. On the live site it now uses the `APP_URL` setting, the same as invite links.
4. **Browser safety headers added** (`next.config.ts`):
   - a rule for which sites the app may load from (CSP);
   - no framing by other sites;
   - no type guessing;
   - a referrer rule;
   - camera and location for this site only;
   - HTTPS-only on the live site;
   - and the "made with Next.js" label is removed.
5. **New test:** one agent can't see, drop or read another agent's showing pick.
6. **New test, from the Job board work:** only the job's owner can pick a quote or switch the job.
7. **Wrong-password limit per person** (founder OK, 2026-12-17). After 5 wrong passwords for one email within 15 minutes, that email waits 15 minutes. The screen says "Too many wrong tries. Wait 15 minutes, or use Forgot password." A right password clears the count. The database keeps only a scrambled form (hash) of the email, and only the server can read it. Database change 043, file `src/lib/sign-in-limit.ts`, 4 tests in `tests/db/sign-in-limit.test.ts`. If the counter itself ever fails, sign-in still works, and Supabase's own limit still applies.

## Needs a decision or a setting before launch
- ~~Limit on wrong-password tries per person~~: **built** (see fix 7).
- **Supabase sign-in settings** (in the dashboard, not in code): turn on leaked-password protection, set the minimum password length to 10 to match the app, and set the live site's address as the only allowed redirect. Ask before any hosted setting is changed.
- **`APP_URL`** must be set to the live address when the site goes online.
- **The map:** once a maps service is added, its sites must be added to the CSP rule in `next.config.ts`, or the map will be blocked.

## Not checked here
- Payments (Stripe isn't built yet).
- A real outside "penetration test". Worth paying for once, before real money moves.
