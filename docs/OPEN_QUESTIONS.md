# Open questions: do not guess, ask the founder

## Business decisions
1. **Management fee:** one rate (8 percent or 10 percent) or two tiers matching Standard and Premium plans?
2. **Quarterly technology and walkthrough charge:** how much, and billed to the owner how?
3. **Middleman fee on repairs:** a percent or a flat amount? Shown to the owner as a separate line or built into the price? *Partly decided 2026-12-16: shown as a separate line; 10 percent is a test value only, real rate still open.*
4. **Trip fee** when an owner cancels after the pro is on the way: amount?
5. **Pro cancellation, running late and urgent-repost rules:** proposed but never confirmed. Phase 2 skips them (see BUILD_PLAN); needed before the Pro offers and standing are finished. Until then the Control center's Late tile uses a temporary rule (no check-in 12 hr after paying for Urgent, 36 hr for Premium, 5 days for Standard), set in `src/config/repairs.ts`.
   - Also open: how the pro's "one chance to fix" works after an owner reports a problem (spec 3.3, 4.1 item 5): a second visit with new photos, and how long they get. Phase 2 lets HBI decide right away.
6. **Agent fee split:** when one agent shows a unit and another signs the tenant, who gets the leasing fee? Does the showing agent get a share? Needs the broker's input.
7. **Standing meter formulas:** how each input counts and what the cutoffs are.
8. **Rent:** collect inside HBI Hub or keep it in Hemlane and link out (button "Pay rent in Hemlane")? Decide before Phase 5. *Decided for now 2026-12-17: stays in Hemlane with a "Pay rent in Hemlane" button; may move in later.*
9. **HBI emergency phone number** for the tenant emergency card. *Placeholder until the founder gives it (2026-12-17).*
10. **Size of the HBI Network** at launch, and how pros are approved.
11. **"HBI Hub" naming scope:** should "HBI Hub" replace "HBI Property Management" in headers, the invite email and the web portal, or stay as the app name only? **Until decided:** splash, sign-in and app name say "HBI Hub"; screen headers keep "HBI PROPERTY MANAGEMENT". Put every brand string in one config file so changing it is a one-line edit.
12. **Name check:** confirm "HBI Hub" is clear in the app stores and trademark search.

## Legal and compliance (ATTORNEY)
- Management agreement language for fees, mark-ups, auto-approve and the 48-hour review.
- How owner and held repair money is held (trust or escrow account, provider hold, or both).
- Rent collection rules if rent moves into the app.
- Contractor status of pros and agents; broker approval for agent payouts.
- Recording consent for walkthroughs (Maryland all-party consent).
- E-signature requirements for lease forms and addenda.
- Privacy policy, terms of use, data retention and deletion.
- Tax forms (1099) process and thresholds.
- Pro location sharing on the way to a job (live map): consent wording in the pro agreement, who may see it, and how long it is kept (plan: deleted at check-in). Built behind the phone's consent pop-up with fake data; check before any real pro uses it.

## Product questions
- Should team roles also limit the Control center's map and feed, or only tabs?
- Do owners see the pro's name before the pro accepts, or only the trade?
- Can a tenant cancel a visit, and what happens to the pro's pay?
- What is the first set of pros and areas for the pilot?
