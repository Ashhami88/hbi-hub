# Phase 5 plan: tenant side

Status: APPROVED 2026-12-17 by the founder ("start Step A"). DONE 2026-12-17: all steps built, and the founder checked it ("Yes, it worked").
Built ahead of Phase 3 and 4 because the Stripe account is on hold (founder's choice, 2026-12-17). Nothing here moves money.

## What the tenant gets (spec 3.4 and 3.8)
**Tabs: Home, Repairs, Updates.** Same look as the prototype `prototype/Tenant.dc.html`; the web portal (`Portal.dc.html`) is the same content on a wide screen with a left menu (Home, Repairs, Payments, Updates, Documents).

**Home, top to bottom:**
1. "Hi, <name>" and "Thank you for being a valued resident."
2. Rent card (see decision 1).
3. Visit card: "No visits scheduled", or the pro's name, job and arrive-by time once a pro accepts, then "<Pro> has arrived, checked in at 3:42 PM", then before and after photos. No map yet (decision 3).
4. Open repair with its status chip, and **Report a new problem**.
5. Forms to sign, with **Sign now**.
6. HBI announcements, with See all.
7. Emergency card: **Call HBI**, "Fire or gas: call 911 first" (number is a placeholder, decision 4).
8. "How are we doing?" 1 to 5 stars plus an optional comment, then a thank-you.

**Repairs:** history list; tap one to see what was done, notes, before and after photos, and **This problem came back** (starts a new report linked to the old one). **Report a problem:** "What's wrong?" choices, "Tell us more", a photo, **Send to HBI**, then "Request received", a ticket number, and "you'll get 24-hour notice".

**Updates:** forms that need a signature, notices with **Got it**, announcements. Form screen: full text, "I read this form and agree to sign it electronically" checkbox, type your full name, then "Signed <date>, a copy stays here". Each signature is saved with the time and in the audit log, and cannot be changed. **ATTORNEY:** e-signature rules.

**Invite and first sign-in:** the HBI team adds a resident (name, email, property and unit, rent, due day) and sends an invite. The tenant opens a single-use link, makes a password, then sees a **startup checklist** (confirm details, turn on notices, see the emergency number). The team sees who finished.
- Sending real email needs an email service account (another sign-up, like Stripe). Until then the team screen shows **Copy invite link**, so we can test with the fake accounts. Real email comes with the email service.
- Only the small "Add a resident" and "Send invite" screen is built now. The full Residents list and the team's Updates screen (sending notices and forms) are Phase 6. For testing, sample forms, notices and announcements are added to the fake data.

## Privacy rules (tested like Phase 2)
- A tenant sees only their own unit, repairs, forms, notices and announcements sent to them.
- A tenant never sees another tenant, the owner's money, the repair price, the pro's earnings or the lockbox code.
- The owner sees the tenant's report, but not the tenant's private details beyond name and unit.
- The pro sees the tenant's note only after accepting, as today.

## Steps
- **A. Database:** residents and leases, tenant reports, announcements, notices, forms and signatures, feedback, startup checklist. Privacy rules and tests.
- **B. Tenant Home and Repairs** (report a problem, history, came back).
- **C. Updates:** forms and e-sign, notices, announcements.
- **D. Invite, first sign-in and startup checklist;** small Add a resident screen for the team.
- **E. Web portal wide layout.**
- **F. Check every screen** in light and dark mode, phone and wide.

## Decisions for the founder (answered 2026-12-17)
1. **Rent:** stays in **Hemlane for now**. The balance card shows the monthly rent and due day from the lease, a **Pay rent in Hemlane** button (link set in one config place), and no balance or history, because HBI Hub can't see Hemlane's records. Rent may move into HBI Hub later (needs Stripe and the attorney).
2. **Tenant reports go to the HBI team first.** The team sees them in Needs you, then sends one to the owner as a repair to approve and pay (the Phase 2 flow), or closes it with a note. The tenant's status chip shows "With HBI", then "Waiting on owner", then the job's steps.
3. **Live map later** (Phase 6, with the team's property map). For now the visit card shows the pro's name, the job, arrive-by time and check-in time, with no map.
4. **Emergency number:** placeholder "Emergency number coming soon" until the founder gives it, set in `src/config/brand.ts`.

## Done when
A test tenant signs in from an invite, reports a problem that reaches the HBI team, then the owner, then the pro, sees the visit card update, signs a form and reads an announcement.

## Step A notes (done 2026-12-17)
- Migration `20261217000009_tenant_side.sql`: residents (with the startup checklist), tenant_reports (ticket numbers from 1001), updates (announcement, notice, form), update_receipts (seen, Got it), signatures (keep a copy of the form text; locked), feedback. Private `report-photos` storage.
- Actions: report_tenant_problem, add_tenant_report_photo, tenant_jobs (no money, lockbox or owner notes), mark_update_seen, acknowledge_notice, sign_form (tick the box and type the exact full name), give_feedback, tenant_checklist_step; team: send_report_to_owner (Open call at the SAMPLE price; the owner's auto-approve limit applies), close_tenant_report (note required, the tenant sees it).
- A tenant sees jobs on their unit only from their move-in record date, so a new tenant never sees the last tenant's history.
- Fake data: test.tenant (A1 Unit 1), test.tenant2 (B1 Unit 1), test.autotenant (Automated test property); sample announcement, two notices, a sample pet form.
- Tests: `tests/db/tenant.test.ts` (23 tests), all 49 database tests pass.

## Step B notes (done 2026-12-17)
- Tenant Home: rent card (rent and due day, "Pay rent in Hemlane", link in `src/config/brand.ts`), visit card (booked, arrived with check-in time, or work done in the last 3 days with photos; no map), open repair, Report a new problem, forms to sign, announcements, emergency card (number placeholder in `brand.ts`), "How are we doing?", Sign out. Unit pill in the header.
- Repairs: New request / History pills, history list, detail with steps, notes, photos and "This problem came back". Report form: what's wrong, tell us more, optional photo (photos only for now; video later), Send to HBI, Request received with the ticket number.
- HBI team: tenant reports show first in Today's NEEDS YOU ("Open") and at the top of Jobs with **Send to owner** (pick timing, optional note, shows the SAMPLE price and whether it auto-approves) or **Close** (note required; the tenant sees it).
- Migrations 10 (`my_home`) and 11 (`tenant_jobs` also says the issue).
- Not in this step: "Message the pro" (no in-app messaging yet), the live map (Phase 6), Updates screens (Step C), invite and checklist (Step D).
- Tests: 27 quick tests, 52 database tests pass.

## Step C notes (done 2026-12-17)
- Updates tab: Needs your signature, Notices (Got it, then "You confirmed you saw this"), Announcements, "Also email me official notices" (saved now; email goes out once an email service is connected), Signed forms (your copy).
- Form screen: full text, "I read this form and agree to sign it electronically", type your full name exactly, Sign form, then "Signed <date> · A copy stays here". A signed form always shows the exact text that was signed.
- Opening Updates records "seen" for each item (for the team's future "seen by 3 of 4").
- A second sample form, "Parking rules (sample, signed during Claude check)", was added and signed by the fake tenant during the check; the Pet addendum is left unsigned for the founder to try.
- Tests: 27 quick tests, 53 database tests pass.

## Step D notes (done 2026-12-17)
- Team > Residents (Admin, Operations, Leasing): "+ Add a resident" (full name, email, property and unit, monthly rent, due day), then "Send invite" shows a single-use invite link with "Copy invite link". Email isn't connected yet, so the team sends the link themselves.
- Each resident shows Invited / Signed up / Setup done. "Resend invite" makes a fresh link for someone who hasn't signed up.
- The tenant opens the link, creates a password, and lands on the startup checklist: confirm details, choose notices (email copy or app only), see the emergency number. "Finish later" is allowed; Home shows a "Finish setting up · N of 3 done" card until it's done. "Add a payment method" is left out while rent stays in Hemlane.
- Adding and inviting are written to the audit log.
- Fake resident "Nina Newtenant (test)" at Sample Property A1 Unit 2 was made during the check and finished setup.
- Tests: 27 quick tests, 57 database tests pass.

## Step E notes (done 2026-12-17)
- On screens 1024px and wider, the tenant side becomes the web portal: header across the top, a left menu (Home, Repairs, Payments, Updates, Documents), and a wider page. Home puts the visit, repair, forms, announcements and emergency cards in two columns.
- Phones are unchanged (three bottom tabs). The other four sides are unchanged.
- New small pages: Payments (rent amount, due date, Pay rent in Hemlane; history stays in Hemlane) and Documents (signed forms). On phones these are reached from Home's rent card and Updates' Signed forms.
- Checked at 1280 wide and phone size, light and dark. Tests: 28 quick tests pass.

## Step F notes (final check, 2026-12-17)
- Every tenant screen loads for the sample tenant: Home, Repairs, Report a problem, each repair detail, Updates, both forms, Payments, Documents, Setup, and the "not found" pages.
- Privacy: another tenant gets "not found" on this tenant's repairs and forms; owners and tenants are blocked from sides that aren't theirs; signed-out visitors go to sign-in.
- Looked at phone and computer sizes, light and dark. No console errors. No fixes needed.
- Tests: 28 quick tests, 57 database tests, type check and lint all pass.
- Sample data left for the founder to try: Pet addendum (unsigned), smoke detector notice (no Got it yet), tenant reports #1005 and #1008 with HBI.
- Still open: emergency number (placeholder), email service for invites and notices, rent in Hemlane (OPEN_QUESTIONS 8), live map (Phase 6).

## After the check (2026-12-17)
- US wording on the signing screen: "You checked", "Check the box to agree first".
- The home pill in the header shows the full property name and unit (two lines on phones).
