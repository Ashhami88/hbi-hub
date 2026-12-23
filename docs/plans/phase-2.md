# Phase 2 plan: the repair loop with fake money

Status: APPROVED 2026-12-16 by the founder. All four steps built and tested 2026-12-16; founder checked it 2026-12-17. DONE.

## Founder decisions for this phase (2026-12-16)
- **Repair fee (test value):** 10 percent, shown to the owner as a **separate "HBI fee" line** before paying. Owner pays = pro's price + HBI fee. It is one setting, so the real rate (open question 3) is a one-line change.
- **Who does it:** build **Open call** and **Name the price** now. **Pick a pro** and **Take bids** come later with the Job board and HBI Network.
- **Open call prices:** a small price list per issue, marked SAMPLE, until HBI sets real prices.

The goal: an owner asks for a repair, pays (fake), a pro does it with photos, the
owner reviews within 48 hours, and the HBI team can settle a dispute. Every step
is logged. No real money and no payment provider yet (that is Phase 3).

## Built in four steps, each checked before the next

**Step A: The records behind it (no new screens)**
- Units on properties, an owner's plan (Standard or Premium), and the auto-approve limit (default $75, $25 steps).
- Jobs with a status that only moves forward: requested → waiting for payment → paid, open for pros → accepted → checked in → photos added → closed, under review → approved (or timed out) / problem reported → settled.
- A **fake money ledger**: hold the owner's money, pay the pro, keep HBI's fee, refund. Each line is written once and can never be edited or deleted.
- An **audit log** with the same "can't be edited" lock: who, what, when, amount, why.
- Database rules so each person only reaches their own jobs, plus tests that prove it.
- Settings in one place: HBI's repair fee, the trip fee ($0 until you set it), the review window (48 hours, shortened for testing).

**Step B: Owner side**
- Request a repair in 3 steps (what, how fast, who does it), then the tracker in the Request tab.
- Home: Pending approval (Approve and pay), Under review (countdown, Approve, Report a problem), My properties, Settings (auto-approve limit). Rent cards and rent alerts are placeholders until Phase 5.
- Cancel: free before a pro accepts; trip fee after.

**Step C: Pro side**
- Offers: the offer card with area only, 2-minute countdown, first to accept takes it; Decline.
- After accept: full address and notes; I'm here, check in (shows the lockbox code); before and after photos (required to close); closed screen with amount pending.
- Photos are stored privately: only that job's owner, pro and the HBI team can open them.

**Step D: HBI team side and the timer**
- Today: Needs you list and Happening now feed (the map comes in Phase 6).
- Jobs: filter tiles (Waiting on owner, In 48 hr review, Disputes, Late) with actions: Pay the pro / Refund owner, Remind owner / Cancel job, View photos / Hold payment.
- The 48-hour timer: a check runs every minute; no answer by the deadline counts as approval and pays the pro.

## Step A notes
- Test accounts added: `test.pro2@example.com` (second pro, for "first to accept takes it") and `test.ops@example.com` (HBI Operations).
- Automated tests make their jobs on "Automated test property" so the sample properties stay tidy. Ledger and audit rows can never be deleted, so test runs leave a trail there by design.
- Not yet built: the pro's "one chance to fix" after a reported problem (spec 3.3). Planned for Step C/D; HBI already decides the dispute.

## Step B notes
- Added beyond the prototype: an optional "Anything the pro should know?" note on step 3, and the plan chip (Standard or Premium) in the owner header, per the spec.
- Payout, rent and occupancy cards and Rent alerts are placeholders until Phase 5.
- `npm run demo:pro` plays the test pro (accept, check in, two plain photos, close) on paid jobs. Still handy for trying the owner review without switching accounts.

## Step C notes
- Offers tab: one offer at a time (area only, 2-minute countdown, Accept or Decline), "Your jobs in progress" above it, and an empty screen that checks for new offers every 20 seconds.
- Running out of time counts as passing on the offer for that pro. The countdown restarts if the pro reloads the screen; a stored per-pro offer clock can come with live push (Phase 6).
- Job screen follows the prototype's 3 steps: details and check in (lockbox code after check-in), before and after photos (camera opens on phones), then closed with the amount pending, the review clock and this week's total.
- New database update: the pro now sees the owner's note after accepting (never on the offer).
- Left out for now: the map, distance and Navigate button (Phase 6), the "Bring" tool list, the optional video walkthrough and the condition check (not in Phase 2). Job board and Profile tabs stay empty until their phases.
- All times show in Baltimore time.

## Step D notes
- The 48-hour timer runs inside the database every minute (pg_cron job `expire-reviews`). Checked live: a review whose deadline had passed was approved by itself within a minute, and the pro was paid (test money).
- Today: greeting, the Late count, Needs you (disputes, late, waiting on owner; Remind owner works right there, Decide and View open the job), jobs completed in the last 7 days, and Happening now (each job's latest step in the last 24 hours).
- Jobs: the four tiles filter the list. Dispute: Pay the pro or Refund owner. Waiting on owner: Remind owner (recorded; email comes later) or Cancel job. In review: View photos or Hold payment. Every money decision asks why, and the reason goes in the log with the person's name.
- Late uses a temporary rule until OPEN_QUESTIONS 5 is decided; Reassign and Call pro wait for those rules.
- Only Admin and Operations see jobs. Leasing and Bookkeeper get a short note instead (spec team roles).
- Placeholders: the property map (Phase 6), Rent paid (Phase 5) and Avg rating. The Updates, Residents and Team tabs stay empty until their phases.
- The automated tests' own property is hidden from the Control center so it shows only the sample properties.
- Not built: the pro's "one chance to fix" (added to OPEN_QUESTIONS 5).

## Not in Phase 2
Pro cancellations, running late, urgent reposts and standing penalties (open question 5);
early offers by standing (formulas open); the tenant's view of the visit and 24-hour
notice (Phase 5, the tenant side); the live map (Phase 6); real payments (Phase 3).
"Late" jobs show in the tile, but Reassign and Call pro wait for the running-late rules.

## Done when
The whole loop runs with three test accounts (owner, pro, team); the timer works on the
short test setting; and the ledger adds up: owner paid = pro paid + HBI fee + refunds.
