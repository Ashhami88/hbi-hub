# HBI Hub launch checklist

The goal is an Amazon Flex style work hub for property management: HBI posts
work, approved pros and showing agents pick it up, and the app tracks the job
through completion and payment. This checklist separates the working test
flows from the items that still block a real launch. Keep fake people and test
money in place until the attorney and founder approve the pilot.

## Flex style work loop

- [x] Repair request, owner approval, offer pickup, check-in, required photos,
  48-hour review and HBI dispute decisions. Proof: [Build plan](BUILD_PLAN.md),
  Phase 2.
- [x] Agent showing blocks, pick/drop rules and sample fee recording. Proof:
  [Build plan](BUILD_PLAN.md), Phase 7.
- [x] Private pro location storage, consent prompt, check-in deletion and role
  checks. Proof: [Live map plan](plans/live-map.md), Steps A and B.
- [ ] Complete the tenant's phone test with two test accounts, light/dark mode
  and the app open on both devices. Owner: HBI founder. Proof: [Live map plan](plans/live-map.md), Step D.
- [x] Founder approved sending fresh pro and home coordinates to Google Routes
  API for driving ETA. The tenant's direction diagram stays on-device; no
  street basemap receives coordinates. Proof: [Live map plan](plans/live-map.md),
  Step C.
- [ ] Create and configure a server-only Google key restricted to Routes API;
  add it to the local and Vercel server environments without pasting it in
  chat. Owner: HBI founder. Proof: [Live map plan](plans/live-map.md), Decision A.
- [ ] Check the deployed job thread with tenant, assigned pro, and HBI
  Operations/Admin accounts; verify an unrelated tenant, owner, other pro,
  Leasing and Bookkeeper are blocked. Phone numbers and likely entry-code
  patterns are blocked. Message retention still needs attorney review. Owner:
  HBI founder and developer. Proof: [Job messages plan](plans/job-messages.md).
- [ ] Build and verify Stripe Connect in test mode: owner payment, held funds,
  pro onboarding, release, refund and matching ledger. Owners: HBI founder,
  attorney and accountant. Proof: [Build plan](BUILD_PLAN.md), Phase 3.
- [ ] Approve one real pilot job and rollback plan after Phase 3. Owners: HBI
  founder and attorney. Proof: [Build plan](BUILD_PLAN.md), Phase 4.

## Security and operations

- [x] Database access, role separation, private photo storage, money totals,
  browser headers, client secrets and dependencies reviewed. Proof:
  [Security review](plans/phase-8-security-report.md).
- [ ] Add a per-person sign-in attempt limit and limits for password reset,
  invites and problem reports. Owner: HBI developer; founder to review before
  launch. Proof: [Security review](plans/phase-8-security-report.md).
- [ ] In Supabase, enable breached-password protection, set the 10-character
  minimum and restrict sign-in redirects to the production address. Owner: HBI
  founder. Proof: [Security review](plans/phase-8-security-report.md).
- [ ] Configure `APP_URL` to the final production address. Owner: HBI founder.
- [ ] Add the live website to the Google Maps key's allowed websites, with a
  budget alert. Owner: HBI founder.
- [ ] Add error tracking inside Supabase and show errors to Admin. Owner: HBI
  developer. Proof: [Phase 8 plan](plans/phase-8.md), Step C.
- [ ] Set up nightly database copies to the founder's chosen folder and test a
  restore. Owner: HBI founder and developer. Proof: [Phase 8 plan](plans/phase-8.md), Step C.
- [ ] Build and test Admin-only personal-data removal; preserve money and audit
  history under the approved “Removed person” label. Owner: HBI developer.
  Proof: [Phase 8 plan](plans/phase-8.md), Step D.
- [ ] Draft a data-retention schedule that covers job messages for attorney
  review. Owners: HBI founder and attorney. Proof: [Phase 8 plan](plans/phase-8.md), Step D.
- [ ] Draft privacy policy and terms with fake company details; attorney must
  approve before publication. Owners: HBI founder, attorney and developer.
  Proof: [Phase 8 plan](plans/phase-8.md), Step E.
- [ ] Build the year-end pro and agent payment report from the ledger; accountant
  confirms the threshold for the reporting year. Owners: HBI developer and
  accountant. Proof: [Phase 8 plan](plans/phase-8.md), Step E.

## Decisions and launch gates

- [ ] Finalize owner management, repair, trip and inspection fees. Owners: HBI
  founder and attorney. Proof: [Open questions](OPEN_QUESTIONS.md).
- [ ] Attorney approves how owner repair funds are held, contractor terms,
  location-sharing language, entry notices, e-signatures, privacy, retention,
  deletion and 1099 process. Owner: attorney. Proof: [Open questions](OPEN_QUESTIONS.md).
- [ ] Broker approves showing fee splits and agent payout process. Owner: HBI
  broker. Proof: [Open questions](OPEN_QUESTIONS.md).
- [ ] Confirm the emergency phone number, first pilot area and pro vetting
  checklist. Owner: HBI founder. Proof: [Open questions](OPEN_QUESTIONS.md).
- [ ] Check each role on a phone and computer against the product spec. Owner:
  HBI founder. Proof: [Product spec](PRODUCT_SPEC.md).
- [ ] Review Vercel settings, production redirect URLs, keys, test-account/data
  removal and real email settings. Owner: HBI founder. Proof:
  [Go online plan](plans/go-online.md).
