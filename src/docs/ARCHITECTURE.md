# HBI Hub: how the pieces fit

One page, plain words. Update it when a piece changes.

## The pieces
| Piece | What it is | Why |
|---|---|---|
| **App** | One Next.js web app in TypeScript. Works on phones and computers and installs to a phone's home screen. | One codebase for all five sides and the tenant web portal. No app-store wait for version 1. |
| **Database and sign-in** | Supabase: a hosted Postgres database with accounts, password reset and file storage (photos). | Its row-level security lets the database itself refuse to show anyone rows that are not theirs. |
| **Payments** | Stripe Connect, in test mode until the founder says otherwise in writing. | Holds owner money, pays pros, keeps HBI's fee, refunds, contractor onboarding and 1099s. |
| **Email** | Resend. | Invites, password reset, notices, reminders. |
| **Maps** | Mapbox. | The live map and pro ETA. |
| **Hosting** | Vercel. | Made for Next.js; free while we build. |

## People and roles
- A **person** has one account and can hold several roles (Pro, Owner, Tenant, Agent, HBI team).
- HBI team members also have a **team role**: Admin, Operations, Leasing or Bookkeeper (spec 2.2).
- After sign-in, the app opens the side for the role picked on the sign-in screen, if the person holds that role.

## Who can see what (the most important rule)
Access is checked in **three places**, so a bug in one does not leak data:
1. **Database (row-level security):** every table has rules like "an owner reads only rows for properties they own". This is the real lock.
2. **Server:** every action that changes data checks the person's role and ownership again.
3. **Screens:** hide what a person cannot use. This is for comfort, never for safety.

Automated tests sign in as different test users and prove each can only reach their own rows (for example, owner A cannot read owner B's properties).

Only the server's secret key can write accounts, roles, invites and properties. New Supabase projects don't grant that key table access on their own, so a migration grants it explicitly (`supabase/migrations/20261216000002_server_access.sql`). Add new tables to such a grant too.

## Money
- Owner pays → Stripe **holds** the money → work is done → 48-hour review → money is **released** to the pro, HBI's fee kept, or **refunded** after HBI settles a dispute.
- The app never sees or stores card or bank numbers; Stripe's own forms collect them.
- Every money movement writes a row to an **audit log** that nobody can edit or delete (who, what, when, amount, why).
- Phase 2 uses a fake ledger in the database (`ledger_entries`: hold, pay_pro, hbi_fee, refund_owner, trip_fee_to_pro). Stripe test mode joins in Phase 3.
- For every finished job, money held = pro paid + HBI fee + refunds + trip fee. The tests check this on every path.
- Ledger and audit rows have two locks: no edit or delete permission for anyone, and a trigger that refuses edits and deletes even from the database's own administrator.

## Job steps live in the database
Every step of a repair job is a database action (`supabase/migrations/20261216000004_repair_loop_actions.sql`): `request_repair`, `pay_job`, `cancel_job`, `accept_offer`, `check_in`, `add_job_photo`, `close_job`, `approve_job`, `report_problem`, `settle_dispute`, `hold_payment`, `remind_owner`, `expire_reviews`. Each checks who is asking and that the job is at the right step, then changes the job, the ledger and the audit log together, or nothing at all. Screens only call these actions; nobody signed in can write job, money or log tables directly.
Pros see open offers only through `list_open_offers` (area only, never the address). After accepting, `job_details_for_pro` shows the address and notes; the lockbox code appears only after check-in.
Prices are fixed on the job when it is requested, so changing the fee setting never moves an existing job.

## Timers
The 48-hour review, the offer expiry and the 24-hour drop rule run on the server, not in the phone, so closing the app cannot stop them. Tests can shorten them. The review window and offer expiry are in `app_settings`; `expire_reviews()` approves timed-out jobs and only the system may run it. A pg_cron job (`expire-reviews`, migration 8) runs it every minute inside the database.

## Code layout
- `src/app/`: screens (each folder is a page)
- `src/components/`: shared pieces (logo, header, splash, theme toggle)
- `src/config/brand.ts`: every piece of brand text, so a name change is one edit
- `src/lib/`: helpers
- `docs/`: spec, plan, design, open questions, this note
- `prototype/`: the design reference (not production code)
