# HBI Hub: build plan

Build in small phases. Each phase ends with something the founder can click and a "done when" check. Do not start a phase until the one before it is approved. Fake data and test-mode money until Phase 8.

## Phase 0: Plan and set up (no features yet) — DONE 2026-12-16 (founder checked)
- Confirm the stack in plain English with the founder (see CLAUDE.md).
- Create the repo, the project structure, the test setup, and an environment file template (no secrets committed).
- Write a one-page architecture note: how the roles, database and payments fit together.
- **Done when:** the app starts, shows a blank "HBI Hub" screen with the splash, and one test passes.

## Phase 1: Sign-in and five empty sides — DONE 2026-12-16 (founder checked)
- Accounts, sign-in, sign-out, password reset.
- Five roles (Pro, Owner, Tenant, Agent, HBI team) and the role picker from the prototype's SignIn screen.
- Invite-only accounts for tenants and team members.
- Each side opens an empty home screen with the right header and tabs.
- Light and dark mode, splash, logo.
- Database rules so each role can only read its own data. Write the tests that prove an owner cannot read another owner's rows.
- **Done when:** the founder can sign in as each of the five test users and see only that side. Access tests pass.

## Phase 2: The repair loop with fake money — DONE 2026-12-17 (founder checked)
The smallest version of the business. Everything here uses a "fake payment" ledger, not a payment provider.
1. Owner requests a repair (3-step flow).
2. Owner approves and "pays" (fake). Auto-approve limit works.
3. Pro sees the offer, accepts, checks in, adds before and after photos, closes the job.
4. Owner gets the 48-hour review with a countdown; Approve, Report a problem, or timeout equals approval.
5. HBI team sees the job on Today and Jobs, and can settle a dispute (Pay the pro or Refund owner).
6. Every step writes to the audit log.
7. Cancellation scope for this phase: only the owner cancellations in spec 4.1 item 6. Pro cancellations, running late and urgent reposts wait for the founder's decision (OPEN_QUESTIONS 5) and are not built in Phase 2.
- **Done when:** the whole loop runs end to end with three test accounts, the 48-hour timer works (with a test setting to shorten it), and the ledger totals match.

## Phase 3: Real payments in test mode
- Connect the payment provider in **test mode only**.
- Pros onboard as payees (test data). Owner payment is held, then released to the pro, with HBI's fee kept.
- Refunds for disputes. Trip fee on late cancel (once the amount is decided).
- **Done when:** the Phase 2 loop works with test cards, held funds, release, refund, and the ledger matches the provider's test dashboard.

## Phase 4: One real pilot job
Only after the founder says yes in writing and the **ATTORNEY** items in OPEN_QUESTIONS (management agreement, how funds are held) are cleared.
- One real repair at the founder's pilot property (address kept outside this repo, in her private notes), with real people who agreed to be part of the pilot.
- Founder watches every step. A rollback plan exists.
- **Done when:** one real job is paid out correctly and the founder can read the statement.

## Phase 5: Tenant side — DONE 2026-12-17 (founder checked)
- Home, rent view (per the rent decision in OPEN_QUESTIONS), live arrival card, repair report and history, forms and e-sign, announcements, notices with "Got it", feedback, emergency card.
- Invite email and the startup checklist. Tenant web portal layout.
- **Done when:** a test tenant can sign in from an invite, report a problem that appears to the owner and pro, see the pro's ETA, sign a form and read an announcement.

## Phase 6: HBI team Control center — DONE 2026-12-18 (founder checked; Google map added 2026-12-17, founder checked)
- Today (map, pins, needs-you, feed), Jobs actions, Updates (send and sent list), Residents (add, invite, resend), Team (invite and role).
- **Make the team roles real:** an Operations user must not see money tabs, a Bookkeeper must not see residents or jobs. Test it.
- **Done when:** each of the four team roles sees only what the spec says.

## Phase 7: Agent showing blocks and the HBI Network — DONE 2026-12-18 (founder checked; fees are SAMPLE, record only)
- Block calendar, pick up and drop, the 24-hour rule, standing, fee shown when it rents.
- Fee recording when a lease is signed and rent clears (record only; payouts go through the broker, per the broker's process).
- HBI Network list, pro detail, verified reviews, request this pro.
- **Done when:** an agent can pick and drop blocks with the right standing effects, and an owner can browse the network and request a pro.

## Phase 8: Hardening and launch checklist
- A security review of sign-in, role rules, payments and file uploads. Fix what it finds.
- Backups, error tracking, rate limits, privacy policy, terms, 1099 flow, data deletion process.
- Attorney sign-off list complete. Pricing and fees final.
- **Done when:** every item in LAUNCH_CHECKLIST (create it from this phase's list) is checked by the founder.

## Marketing department (Phase 1 and 2) — DONE 2026-12-30 (live; founder to check)
- Seventh department, "Marketing". Overview (tiles, Active Campaigns, Lead Pipeline, Performance, Tasks, Content Calendar), plus Campaigns, Content Calendar and Tasks pages.
- Only real data: rental-lead counts come from a counts-only database function; campaigns, posts and tasks are typed in by the team. Reach and leads are labeled "entered by you". Nothing posts to social media.
- Not built yet: Media & Assets, Analytics (needs real connections), campaign photos, owner-lead tracking.

## Rules for every phase
- Start with a short written plan and wait for approval.
- Keep the prototype's look. Ask before changing any screen's layout.
- Each phase: tests, a "what to click" note, and a summary of what changed.
- Keep this file updated: mark phases done, with the date.
