# HBI Hub: project rules for Claude Code

Read this file first in every session. It is short on purpose. The details live in `docs/`.

## What we are building
**HBI Hub** is the app for **HBI Property Management** (Baltimore, Maryland). One app, five kinds of people, one login system:

| Side | Who | Main job |
|---|---|---|
| Pro | Maintenance pros and inspectors (1099 contractors) | Take repair offers, check in, add photos, get paid |
| Owner | Property owners | Approve and pay for work, review it, see payout and rent |
| Tenant | Residents | Pay rent, report problems, sign forms, read announcements |
| Agent | Licensed showing agents (1099, under HBI's broker) | Pick showing blocks, paid a fee when a unit rents or a sale closes |
| HBI team | The founder and staff | See everything, dispatch, settle disputes, send notices, manage residents and team |

The founder is not an engineer. She directs the work in plain English. Explain choices in plain words, and ask before big decisions.

## The source of truth
- `docs/PRODUCT_SPEC.md`: every screen, rule, role, data object and money flow.
- `docs/BUILD_PLAN.md`: the order to build in, with a "done when" check for each phase.
- `docs/DESIGN.md`: colors, type, spacing, light and dark mode, logo.
- `prototype/`: the clickable design prototype (`prototype/drafts/` holds logo and look-comparison boards, reference only) (`*.dc.html`). Use it as the visual reference. It is **not production code**: do not copy its markup or its framework. All numbers and names in it are **sample data**.
- `docs/OPEN_QUESTIONS.md`: decisions not made yet. Do not guess these. Ask.

If the spec and the prototype disagree, the spec wins. Keep real addresses and names out of this repo; use placeholders. If the spec is silent, ask.

## How to work
1. **Plan before you build.** For each phase, write a short plan, wait for approval, then build.
2. **One phase or one feature per session.** Keep sessions small.
3. **Do not change an existing screen's look or layout without showing the plan and getting an OK.** The founder has been burned by unapproved changes.
4. **Use fake data only** until the security review in the last phase. No real names, addresses, bank details or tenant records in code, tests, seeds or screenshots.
5. **Money is in test mode** until the founder says otherwise in writing. Never move real money in development.
6. After each step, run the app and the tests, and tell the founder what to click to check it.
7. Keep commits small with clear messages. Never commit secrets. Keys go in environment variables.

## Non-negotiables
- **Access control lives in the database and the server, not only in the screens.** Every query is limited by the signed-in person's role and what belongs to them. An owner can never read another owner's data. Test this.
- **Never store card or bank numbers.** Use the payment provider's hosted fields and tokens.
- **Every money movement is logged** (who, what, when, amount, why). Logs cannot be edited.
- **Auto-approve and the 48-hour review are business rules.** Build them exactly as the spec says.
- **Licensed work stays with licensed people.** Showings, lease talk and property features are for licensed agents. Unlicensed staff can schedule, answer and forward. The app must not blur this.
- **Recording and entry rules:** tenants get 24-hour entry notice. Do not build video or audio recording features that skip the consent step in the spec.
- Nothing in this repo is legal advice. Items marked **ATTORNEY** need legal sign-off before launch.

## Suggested stack (confirm in plain English before starting)
One codebase that works on phones and the web (a responsive web app that installs like an app). TypeScript. A hosted database with built-in sign-in and row-level security (for example Supabase). Stripe Connect for payments. Email through a transactional email service. A maps service for the live map. If you recommend something different, explain why in two sentences and ask.

## Style of replies to the founder
Short. Plain words. Say what you did, what to click to check it, and the one decision you need from her. No jargon without a one-line explanation.

## Technical notes
- This project uses a new Next.js version that differs from older ones: read `AGENTS.md` before writing code.
- Every piece of brand text lives in `src/config/brand.ts`. Colors live in `src/app/globals.css`.
