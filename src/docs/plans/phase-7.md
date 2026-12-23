# Phase 7 plan: agent showing blocks and the HBI Network

Status: DRAFT 2026-12-18. APPROVED 2026-12-18 ("Yes, start Step A"). Step A done 2026-12-18. Fake data only. No money moves: agent fees are recorded, never paid, and all are marked SAMPLE.

**Done when (BUILD_PLAN):** an agent can pick and drop blocks with the right standing effects, and an owner can browse the Network and request a pro.

## What exists today
- The Agent side is an empty screen with one test agent account.
- Pros have a profile with their trades only. There are no license, insurance or background check marks, no ratings and no reviews.
- Owners approve finished work or report a problem. They don't rate the pro.
- Repair requests go out as an open call or at a named price. There is no "pick this pro" route.

## Part 1: Showing blocks (spec 3.5)
1. **HBI makes the blocks** (Admin and Leasing; spec 2.2 gives Leasing "showing schedules"):
   - Each block has a property (and unit if one), a date, a start and end time, the number of agent spots, the fee if it rents (SAMPLE $450 or $500), and an optional "Hard to rent: +$100 bonus".
   - **Decision A:** where this lives in the Control center.
2. **The agent's screen** is built like the prototype:
   - The **This week** card shows blocks and hours picked, the rule "You are paid when a unit rents or a sale closes, not for showing time", and the standing meter.
   - A **week strip** covers today and the next six days, with "N set" under days that have picks.
   - **Open showing blocks** for the chosen day: time, property, hours, fee if it rents, bonus tag, spots left and **Pick up**.
   - **My blocks** lists each pick with **Drop**. A drop more than 24 hours before the start is free. A drop inside 24 hours says "lowers standing" and asks first.
   - The footer explains that fees are paid after the lease is signed and first month's rent clears (SAMPLE), through HBI's broker, as an independent contractor, with a 1099 at $2,000 or more.
3. **Standing (OPEN_QUESTIONS 7: start simple, show the inputs):**
   - Everyone starts at 100. Each drop inside 24 hours takes off 10, and it counts for 90 days.
   - Great is 90 and up, Good is 70 to 89, and At risk is below 70.
   - These are test values in one settings file, and the screen shows the inputs ("1 late drop in the last 90 days").
4. **The database enforces the rules:**
   - An agent sees only open blocks and their own picks.
   - An agent can't pick a full block, a block that has started, or the same block twice.
   - Picks and drops are written to the activity log.
5. **Agent accounts:** an Admin invites them from the Team tab like staff, with the agent's license number. HBI checks the license by hand, and the agent can't pick blocks until HBI marks it checked.
   - **Leasing agent (founder's request 2026-12-18):** one person can be on the HBI team as **Leasing** and also be a licensed showing **Agent**.
     - The Team invite form gets "Also a licensed showing agent", with a license number field.
     - That person sees the Control center (Today, Updates, Showings, Residents) and the Showing blocks screen.
     - A "Switch to Showing blocks / Control center" link sits in the header for anyone with both roles.
     - They can pick blocks only after HBI marks the license checked, the same as any agent. Without the Agent role, Leasing stays scheduling and support only (spec 7: unlicensed staff may schedule, answer and forward, but not show).
     - The database already lets one account hold several roles. Each side checks its own role, so no access rule changes.
6. **The leasing fee is recorded only:**
   - When a unit rents, HBI marks it rented (lease signed date, first month's rent cleared) and picks the agent who gets the fee.
   - It shows as SAMPLE on the agent's screen and in the Money tab. No payout.
   - **Decision D:** the split question (OPEN_QUESTIONS 6).

## Part 2: The HBI Network (spec 3.7)
1. **Pro checks:** an Admin marks License checked, Insured and Background checked for each pro, with the date. Uploading the documents comes later (spec 6: manual review in version 1).
2. **Owner review after approval (Decision C):** after **Approve**, the owner gets a short card with 1 to 5 stars, "Would you hire them again?" (Yes or No) and an optional note. Only jobs that were approved can be reviewed, so every review is a **Verified HBI job**. Auto-approved jobs can be reviewed for 7 days afterward.
3. **The Network list:**
   - A trade filter (All, Handyman, Plumbing, Electrical and so on).
   - Each pro card shows name, trade, area, rating, "Hired by N landlords and managers" and the checks.
   - Pros with fewer than 5 HBI jobs show **New to HBI** and only their job count.
4. **A pro's page:**
   - Stats: Would hire again %, On time % and HBI jobs. On time uses the same temporary late rule as the Control center until OPEN_QUESTIONS 5 is decided.
   - Reviews show who wrote them ("Owner, 3 units"), the text and the Verified HBI job tag.
5. **Request this pro:**
   - From a pro's page, the owner starts a repair request (the usual price and payment steps) that goes to that pro first.
   - The owner sees the answer in the tracker on the **Request** tab.
   - **Decision B:** what happens if the pro says no.
6. **Who can see it:** owners and the HBI team (Admin and Operations). Pros, tenants and agents can't. Owners see ratings, on time %, would hire again % and the New to HBI label, as the spec decides.

## Changes to existing screens (need the founder's OK, per the project rules)
- **Owner, Under review:** a "Rate this pro" card appears after Approve.
- **Owner, Request tab:** a "Browse the HBI Network" link, and "Requested: <pro name>" in the tracker.
- **Control center:** a place for showing blocks (Decision A), pro checks inside the Team tab or a new list, and SAMPLE leasing fees on the Money tab.
- **Team tab:** "Agent" added to the invite form, with a license number field, and "Also a licensed showing agent" for Leasing.
- **Header:** a side switch link for people with more than one side.

## Steps
- **A. Showing blocks:** the database, rules and tests, then the HBI side for making blocks.
- **B. The agent's screen:** pick up, drop, the 24-hour rule and standing.
- **C. Agent invites (including Leasing plus Agent, and the side switch) and recorded leasing fees.**
- **D. Pro checks and owner reviews.**
- **E. The Network:** list, pro page and Request this pro.
- **F. Check everything** as an agent, owner, pro and each team role, on phone and computer, in light and dark.

## Not in this phase
- Paying agents or pros real money (Phase 3 and the broker's process).
- Pro running-late and cancellation rules (OPEN_QUESTIONS 5).
- Document uploads for licenses and insurance.
- Sales (only rentals for now). The spec mentions "or a sale closes", so sale fees can be added later in the same way.

## Founder's decisions
- **A. Where blocks are made:** a new **Showings** tab in the Control center, for Admin and Leasing only. It holds making blocks, who picked them, and marking a unit rented.
- **B. "Request this pro" and the pro says no** (or doesn't answer in time): the repair goes out to all fitting pros automatically, and the owner is told. The "in time" window is a test setting (proposed: 2 hours for Urgent, 12 hours otherwise).
- **C. Owner reviews:** yes, a quick rating after Approve (stars, would hire again, optional note). It can be skipped.
- **D. Fee split:** for now HBI picks one agent per rented unit. Recorded as SAMPLE only, and changed once the broker decides (OPEN_QUESTIONS 6 stays open).

## Step A notes (done 2026-12-18)
- Database:
  - `showing_blocks` (property, optional unit, start and end, spots, SAMPLE fee if it rents, optional "hard to rent" bonus, note, cancelled) and `block_picks` (agent, picked, dropped, late drop). Pick and drop are built in Step B.
  - Only `create_showing_block`, `cancel_showing_block` and `showing_blocks_for_team` change or list blocks, and only for Admin and Leasing.
  - Agents read live blocks, plus cancelled ones they had picked. Nobody else sees blocks.
- Rules: 30 minutes to 8 hours, in the future, up to 60 days ahead, 1 to 10 spots, fee $0 to $5,000, bonus up to $1,000. Times are entered and shown in Baltimore time.
- **Showings tab** (Admin and Leasing): a "Make a showing block" form (defaults 2 spots, $450 SAMPLE, a $100 bonus if "Hard to rent" is checked) and "Coming up" grouped by day with "N of M picked", agent names and Cancel block (asks first).
- Admin now has 7 tabs. On phones, the pill row scrolls sideways when there are more than 6.
- Leasing sets the SAMPLE fee on a block. It's a schedule detail, not a money screen (no ledger or payouts). The founder can say if only Admin should set fees.
- Made and cancelled blocks show on Today's feed ("made a showing block").
- Sample data: one block, Sun Dec 20, 10 AM to 12 PM, at Sample Property A1, made during the check.
- Tests: `tests/db/showings.test.ts` (3 tests) and quick tests for the Baltimore times.

## Step B notes (done 2026-12-18)
- Database:
  - `agent_profiles` holds the license number and when HBI checked it. The test agent's fake license is marked checked by the seed.
  - `agent_home()` returns the license check, standing, live blocks for the next 7 days, and the agent's own picks.
  - `pick_block` refuses: not an agent, license not checked, cancelled, started, already picked, or full. It locks the block, so two agents can't take the last spot at once.
  - `drop_block` marks a drop inside 24 hours as a late drop. A block HBI cancelled never counts against the agent. A block that has started can't be dropped ("Call HBI").
  - Picks and drops go in the activity log (`block.picked`, `block.dropped`, `block.dropped_late`).
- Standing (test values in `src/config/showings.ts`): 100 minus 10 per late drop in the last 90 days. Great is 90 and up, Good is 70 to 89, At risk is below 70. The screen shows the count of late drops.
- **Agent screen** (`/agent`), from the prototype:
  - This week (blocks and hours), the paid-when-it-rents line, and the standing meter.
  - A 7-day strip with "N set".
  - Open blocks for the chosen day, with Pick up.
  - My blocks, with Drop (free), or Drop (lowers standing) behind a "Drop it anyway?" question.
  - The 1099 and broker footer.
  - The agent side keeps one narrow column on computers, like the other non-team sides.
- Sample data: the test agent picked the Sun Dec 20 sample block during the check.
- Tests: 4 new database tests (7 in `tests/db/showings.test.ts`), plus quick tests for standing and the week strip.

## Step C notes (done 2026-12-18)
- **Team tab invite form:**
  - "Showing agent" is a new choice. It makes an agent-only account: no Control center, just the Showing blocks screen.
  - Leasing has a checkbox, "Also a licensed showing agent". That makes one account with both sides.
  - Both ask for the real estate license number (fake until launch).
  - Without the box, the form says "Leasing can schedule, answer and forward. Only licensed agents show homes."
- **Showing agents list** (Team tab, Admin only): status, license number, and "License checked <date>" or "not checked yet".
  - **Mark license checked** asks "Did you check this license is active with the Maryland Real Estate Commission?" There's also Undo.
  - Agents can't pick blocks until it's checked (from Step B).
  - Database: `agents_list`, `set_agent_license_checked`, both Admin only and logged.
- **Side switch:** anyone with both sides sees "Showing blocks →" in the Control center header, and "Control center →" on the agent screen.
- **Leasing fees (founder's decision D: HBI picks one agent):**
  - "A unit rented" on the Showings tab, Admin only. Pick the property and unit, the agent, the lease signed date and first rent cleared date. The fee is pre-filled from the agent's block, fee plus bonus.
  - Only agents who did a block at that property, one that has already started, in the last 120 days can be picked.
  - The dates can't be in the future, and first rent must clear on or after signing. One fee per lease.
  - `leasing_fees` rows are SAMPLE and locked: they can never be edited or deleted, even with the server key. Each one is logged as `fee.recorded` with the amount.
  - A wrong fee can't be fixed in the app yet. Corrections come with the broker's process.
  - Shown to Admin and the Bookkeeper on the Money tab ("Agent leasing fees · SAMPLE · record only") and to the agent under "My leasing fees". Leasing, Operations, owners and tenants can't see them.
  - Fee records stay off the Today feed, because Operations can see that feed.
- Sample data: "Jordan Leasing Agent (test)" (lee.leasing.test@example.com), Leasing plus showing agent, license SAMPLE-111111 checked. It was made through the Team tab during the check and given the test password.
- Tests: 2 new database tests (9 in `tests/db/showings.test.ts`).

## Step D notes (done 2026-12-18)
- **Pro checks** (Team tab, Admin only):
  - A new "Pros" list shows trades, area and the number of HBI jobs done.
  - Three tap-to-toggle checks: License checked, Insured, Background checked. Each stores the date.
  - Database: `pros_list` and `set_pro_check`, Admin only and logged. Pros can't set their own checks.
  - `pro_profiles` gained `area` (sample: "Sample area") and the three check dates. Uploading documents comes later.
- **Owner reviews** (founder's decision C):
  - After work is approved, the owner home shows a "Rate <pro>" card under Under review: 1 to 5 stars, "Would you hire them again?" Yes or No, an optional note, then Send rating or Not now.
  - It's open for 7 days after approval or auto-approval, once per job.
  - Database: `review_pro` checks it's the job's owner, the job is approved, the 7 days, and once only.
  - `pro_reviews` is locked: it can never be edited or deleted, even with the server key.
  - The owner and HBI job staff can read reviews now. The Network shows them to other owners in Step E.
  - "Not now" hides the card until the page reloads; it comes back until the 7 days end.
- **Fix to an existing screen (no look change):** the owner home and request pages took their card style from a browser-only file, so on the server the cards lost their styling. The styles now live in `src/components/owner/styles.ts`. Cards look as approved again.
- Tests: `tests/db/pro-reviews.test.ts` (3 tests) and a quick test for which jobs can be rated.

## Step E notes (done 2026-12-18)
- **HBI Network** (`/owner/network`, reached from "Browse the HBI Network" on the Request tab):
  - A trade filter (All plus each trade pros list).
  - Pro cards show name, rating, trade and area, "Hired by N landlords and managers" and the checks.
  - Pros with fewer than 5 approved HBI jobs show "New to HBI" and their job count instead of scores.
- **Pro page** (`/owner/network/<pro>`):
  - Checks, and stats: Would hire again %, On time %, HBI jobs. On time uses the same temporary rule as the Late tile (OPEN_QUESTIONS 5).
  - Reviews show "Owner, N units", the note, "Would hire again", the date and a "Verified HBI job" tag. Stars are hidden while the pro is New to HBI.
  - A **Request this pro** button.
- **Database:**
  - `network_pros` and `network_reviews` are for owners and HBI job staff only. Pros, tenants, agents and Leasing are refused.
  - Jobs and reviews on "Automated test property" never count.
- **Request this pro** (founder's decision B):
  - The Request form shows "Sending to <pro> first", with "Send to all pros instead".
  - `request_repair` takes an optional `p_pro`, which must be a Network pro. It's stored as `jobs.requested_pro_id`.
  - After payment, only that pro sees and can accept the offer, for the "first look": 2 hours for Urgent and 12 hours otherwise. These are test values, in the database and in `src/config/network.ts`.
  - If the pro passes (`request.declined` in the log) or the time runs out, every pro sees it.
  - The owner's tracker shows a "Requested: <pro>" card with the time left, or "<pro> couldn't take it / didn't answer in time, so it went to all fitting pros."
- The pro's own offer list doesn't yet say "The owner asked for you". It's a small add-on if wanted.
- HBI team staff can read the Network data, but there's no team screen for it yet. Not needed for "done when".
- Bottom bar: the Network pages highlight **Request**.
- Tests: `tests/db/network.test.ts` (5 tests) and quick tests for the Network labels.

## Step F notes (done 2026-12-18)
- Role sweep of /team/showings, /team/team, /team/money, /agent, /owner/network and /owner:
  - **Admin:** Showings with "A unit rented", Team with Showing agents and Pros, Money with agent leasing fees.
  - **Leasing:** Showings without the fee form.
  - **Bookkeeper:** Money fees only.
  - **Operations:** none of the three tabs.
  - **Leasing plus agent:** both sides, with the switch link.
  - **Agent:** the agent screen and "My leasing fees".
  - **Owner:** Network and rating cards.
  - **Pro and tenant:** blocked from all of them.
- Looked at on phone and computer, in light and dark.
- Fixes during the check:
  - Test runs no longer fill Today's feed with license-check lines. A new automation-only account, `test.autoagent@example.com`, takes the license toggles in tests. Entries about `test.auto…` accounts are skipped on Today, and that account is hidden from the Team tab.
  - The Team tab's pro job counts no longer include automated test jobs, so they match the Network.
  - `next.config.ts` has `allowedDevOrigins` so the founder's phone on the same Wi-Fi can open the dev app (development only).
- Tests: 107 database and 38 quick tests pass. tsc and eslint are clean.

**Status: DONE 2026-12-18 (founder checked: "Yes, it worked").**
