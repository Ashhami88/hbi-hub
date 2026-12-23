# Phase 3 plan: real payments in test mode

Status: APPROVED 2026-12-17 by the founder ("start Step A"). Step A PAUSED 2026-12-17 by the founder (Stripe account later); resume here.

## Goal
The Phase 2 repair loop runs on Stripe in **test mode only**: test cards, held money, payout to the pro, refunds. No real money can move. The live Stripe keys are never put in this project.

## How the money moves (Stripe Connect, "separate charges and transfers")
1. **Owner pays** on a Stripe-hosted page. Card numbers go to Stripe only, never to HBI Hub (CLAUDE.md rule). The card is saved at Stripe so auto-approve can charge it without the owner present.
2. **Held:** the money sits in HBI's Stripe balance. It is not sent to the pro yet. The pro sees "payment secured" as today.
   - Why not a card "hold" (authorize now, capture later): card holds expire after about 7 days. A standard job (3 to 5 days) plus the 48-hour review can run past that.
   - **ATTORNEY:** money held in HBI's own Stripe balance is one of the options in OPEN_QUESTIONS (how held repair money is kept). Test mode is fine; the attorney must OK this before real money.
3. **Approve or timeout:** HBI Hub sends the pro's share to the pro's Stripe account. HBI's fee stays in HBI's balance.
4. **Team picks Refund owner:** Stripe refunds the owner's card.
5. **Owner cancels before accept:** full refund. **After accept:** refund minus the trip fee setting (still $0), trip fee goes to the pro.

## Pros get paid (onboarding)
- New "Get paid" step on the pro Profile tab. It opens Stripe's own sign-up page (Stripe Express). Stripe collects bank and tax details, not HBI Hub.
- A pro cannot accept offers until Stripe says their payouts are on. In test mode Stripe accepts fake test details.
- Stripe Express also handles 1099 forms later (Phase 8 checks the setup).

## Records
- Every Stripe charge, transfer and refund is written to the existing ledger and audit log with its Stripe ID, so totals can be matched with Stripe's test dashboard.
- A team-only check screen compares HBI Hub's ledger with Stripe's for each job.

## Steps
- **A. Stripe account (founder, about 10 minutes, guided click by click).** Create a free Stripe account, stay in test mode, turn on Connect, copy the two test keys into the settings file. No business or bank details are needed for test mode.
- **B. Database:** Stripe IDs on payments, payouts and pro accounts. Keep the fake ledger rows as they are.
- **C. Owner pays with Stripe:** hosted payment page, saved card, auto-approve charges the saved card.
- **D. Pro onboarding and payout:** Get paid step, transfer on approve or timeout.
- **E. Refunds and cancellations, team check screen.**
- **F. Tests:** every money path with Stripe's test cards, including a declined card.

Stripe tells the app about changes through messages sent to a web address (webhooks). This computer has no public address yet, so Phase 3 asks Stripe directly after each step instead. Webhooks are added when the app is hosted.

## Decisions for the founder
1. **Card processing fee** (about 2.9% + 30¢ per card payment): **the owner pays it**, shown as its own line on the bill, like the repair fee. Decided 2026-12-17 as a test setting. **ATTORNEY:** passing card fees to the payer has rules (some states limit card surcharges); confirm before real money.
2. **Pros paid right away** when the job is approved or the 48 hours run out. Decided 2026-12-17.
3. **Start:** approved 2026-12-17.

## Done when
The whole Phase 2 loop works with test cards: held money, payout to the test pro, refund, and the ledger matches Stripe's test dashboard.
