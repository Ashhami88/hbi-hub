# Phase 8 plan: hardening and launch checklist

Status: IN PROGRESS 2026-12-17. The founder asked to complete the app. Fake data only; money stays in test mode.

**Done when (BUILD_PLAN):** every item in LAUNCH_CHECKLIST is checked by the founder.

## The honest picture
Phase 8 can't be finished in code alone. Several launch items wait on other people or on earlier phases:
- **Phase 3** (Stripe test mode) is paused, and **Phase 4** (one real pilot job) needs Phase 3 plus the attorney.
- **ATTORNEY** items: the management agreement, how money is held, contractor status, recording consent, e-signatures, the privacy policy and terms, and 1099s.
- **Pricing**: the management fee, the repair fee (10% is a test value), the trip fee and the tech charge are all still OPEN.

So this phase builds everything that can be built now, and it writes a checklist that shows clearly what's still blocked and who it waits on.

## What exists today
- The code is in a local Git repository at `Documents/HBI Hub/hbi-hub` with commit history, and a Vercel preview exists. There is no Git remote, so there is no off-computer code backup yet. The database is on Supabase.
- The security review reports that all 29 tables have row-level security and 116 database tests plus 44 quick tests pass. See [the security report](phase-8-security-report.md).
- Test sign-in buttons only show while developing.
- Photos sit in a private storage bucket and open through short-lived links.
- There's no error tracking, no backups beyond Supabase's own, no sign-in rate limits, no privacy or terms pages, no 1099 report and no way to delete a person's data.

## Step A: keep the code safe (first, small)
1. Save the work in git, in small, clear commits. Keys stay out of them.
2. Move the project to a folder you choose, so it outlives this session.
3. Optional: a private copy on GitHub. **Decision B** covers this.

## Step B: security review, and fix what it finds
1. **Sign-in:**
   - Password rules, and limits on repeated tries (sign-in, password reset, invite links).
   - Invite links expire and work only once.
   - Test sign-in buttons and `/setup` refuse to run on the live site.
   - Signing out ends the session everywhere it should.
2. **Role rules:**
   - Every table has its lock on.
   - Every database action checks who's asking.
   - The automated tests try each role against every other role's data: owner A vs owner B, tenant vs tenant, pro vs pro, agent vs agent, and the four team roles.
3. **File uploads:**
   - Only photo types are allowed, with a size cap.
   - Files stay private, with no guessable links.
   - A person can only add photos to their own jobs.
4. **Money (fake ledger today):**
   - Recheck that totals always match, that logs can't be edited, and that no screen can change an amount.
   - The Stripe part gets its own review after Phase 3 (**Decision A**).
5. **The website itself:** safe browser headers, no secrets in what the browser downloads, and a check of the add-ons the app uses for known security holes.
6. A short report in plain words: what was checked, what was found, and what was fixed.

## Step C: safety nets
1. **Error tracking:** you find out when a screen breaks for someone (**Decision C**).
2. **Backups:** a nightly copy of the database, plus a tested way to restore it (**Decision B**).
3. **Rate limits** on actions people could repeat on purpose: sign-in, reset, invites and problem reports.

## Step D: people's data
1. **Delete a person's data** (Admin only, **Decision D**). It removes their name, email, phone and photos. Money and activity logs stay, labelled "Removed person", because those logs can never be edited.
2. **Data retention list:** what we keep, for how long, and why. It's a draft for the attorney.

## Step E: privacy, terms and 1099s
1. **Privacy policy and terms of use pages**, linked from sign-in and each side's menu.
   - Plain-words drafts, clearly stamped "DRAFT, NOT LEGAL ADVICE, ATTORNEY MUST REVIEW".
   - Fake company details until the attorney signs off.
2. **1099 report** for the Bookkeeper:
   - Each pro's and each agent's yearly total paid, from the ledger.
   - It flags anyone at or near $2,000 (the 2026 threshold; confirm each year).
   - Tax ID numbers are never stored in HBI Hub. Stripe collects them once Phase 3 is on.

## Step F: LAUNCH_CHECKLIST and final check
1. Write `docs/LAUNCH_CHECKLIST.md`. Each item has a checkbox, who it waits on (you, the attorney, the broker, the accountant, or me), and a link to proof:
   - Every item from this phase.
   - The attorney sign-off list.
   - Final pricing.
   - Phases 3 and 4.
   - Putting the app online (hosting).
   - Changing the database password and keys.
   - Removing test accounts and data.
   - Turning on real email.
2. Check everything as each role, on phone and computer.

## Not in this phase
- Stripe itself (Phase 3), the real pilot job (Phase 4), and going live with real people.
- Writing legal text that's meant to be final. Only drafts for the attorney.

## Decisions (founder, 2026-12-18)
- **A. Order:** review now. Payments get a second, short review after Stripe (Phase 3).
- **B. Backups:**
  - The code goes in a free private GitHub copy. The founder makes the account; no keys or passwords go in chat.
  - Nightly database copies go to a folder she picks.
- **C. Error tracking:** inside Supabase. Errors are saved in our own database and shown to Admin on Today. No outside service for now.
- **D. Deleting a person:** keep money records. Name, email, phone and photos are removed, and the logs stay, labelled "Removed person".
