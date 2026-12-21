# HBI Hub — Product Spec (rebuilt Dec 21, 2026)

Rebuilt from the saved clickable prototype (`prototype/`) and the original design chat. The prototype is the visual source of truth. **Do not redesign; match it.**
Fake data and test-mode money only until a security review and attorney review are done.

## Sides (roles)
| Role | Who | Screens |
|---|---|---|
| Pro | Maintenance pros and inspectors | Offers, Job board, Profile, job flow |
| Owner | Property owners | Properties, Repairs, Reports, Settings |
| Tenant | Residents | Home, Repairs, Payments, Updates, Documents |
| Agent | Licensed showing agents (under HBI's broker) | Showing Blocks |
| HBI team (Control) | Ash and future staff | Control center, Team tab |

Sign-in: pick role (Pro / Owner / Tenant / Agent, HBI team on its own row), email or phone + password, Face ID option. Header says "HBI Hub / by HBI Property Management" (open question: replace "HBI Property Management" in headers and emails).

## Pro
- **Job offer card:** title, type, urgency, "You earn" amount, timing, area (exact address only after accept), tools to bring. Expires in 2:00, first to accept takes it. Decline / Accept $X.
- **Timing tiers:** Urgent = same day, Standard = 3-5 days, Premium = next day.
- **Job flow (3 steps):** (1) Accepted, payment secured, ETA live to tenant, Navigate, address, tenant note, entry notice, "I'm here / Check in", lockbox code at check-in. (2) Photos: before and after both required to close; optional video walkthrough; quick condition check (anything else found goes to another pro, so reports stay honest). (3) Job closed: amount pending, sent to owner, payout after owner review (48 hr max).
- **Offers/Job board:** pick your offers (self-select, Amazon Flex style), "just for you" and owner-picked offers, open quotes (owner wants quotes; pro sets price; shows how many others quoted). Design note: Ash dislikes confusing owner-price vs bid-price layout; keep offers simple, consider side panel / Thumbtack-style.
- **Profile/Standing:** At risk / Fair / Good / Great / Top. Great = new offers 5 min early; Top = 15 min early. Stats: on-time arrival, completion, rating, late cancels (30 days). Badges: license checked, insured, background check. Portfolio required to join.
- **Network:** pros rated by landlords/PMs who hired them; scores after 5 completed jobs; "Request this pro".

## Owner
- **Home:** next payout, rent this month, occupancy, coming up (lease end, walkthrough), Needs You.
- **Approve and pay:** repair scope and price approved and paid before work starts. Canceling after pro en route costs a trip fee.
- **Review (48 hr):** before/after photos; Approve, or Report a problem (reason + photo; pro gets one chance to fix; HBI makes final call). No response in 48 hr counts as approval.
- **Request repair (3 steps):** what's wrong, how fast (tiers), who does it: whole network (first licensed pro takes it at HBI standard rate), pros who worked your property before, or bids / set your own price.
- **Rent alerts**, **Reports** (live inspector camera walkthroughs, recorded video, dated photos, condition notes), **Monthly statement** (rent collected, HBI fee 8% of collected rent, repairs, payout), year-end tax package (coming).
- Inspector who flags a repair never takes it.

## Tenant
- **Home:** balance, Pay rent, payment history; arriving-in ETA + map when pro is on the way; open repairs; forms to sign (e.g. pet addendum, type full name to e-sign); HBI announcements; emergency (fire or gas: 911 first; HBI emergency number TBD); satisfaction rating 1-5.
- **Repairs:** report a new problem (what's wrong, details, photo/video), ticket number, 24-hour notice before visit, repair history with before/after, "this problem came back".
- **Updates:** notices needing signature, scheduled visit notices ("Got it" confirmation), optional official notices in the app.
- **Portal/onboarding:** invite email, create password, app or web portal, startup checklist HBI can see.

## Agent (Showing Blocks)
Pick up open showing blocks by week, drop free up to 24 hours ahead. Paid when a unit rents or a sale closes (not for showing time); fee after lease signed and first month rent clears. Licensed agents, independent contractors under HBI's broker; 1099 at $2,000+.

## Control (HBI team)
Dashboard: rent paid %, avg rating, late, Needs You, jobs completed last 7 days, Happening Now. Send announcements (to everyone or a group, also shown on tenant home). Add a resident (property, unit, rent, due day). **Team tab:** add member, pick role, see CAN / CANNOT see.
Team roles: Admin (everything), Operations coordinator (jobs, disputes, map, residents; no payouts/fees), Leasing and resident support (residents, invites, announcements, showings; no money), Bookkeeper (rent, payouts, statements, fees only).

## Maryland legal notes (have an attorney review)
- Entry: written notice at least 24 hours ahead except emergencies, with date, approximate time, purpose; entry 7 a.m. to 7 p.m. Mon-Sat unless tenant agrees in writing. Post on door or first-class mail; electronic if tenant elected.
- Video **with sound** needs consent of everyone recorded (all-party consent). Silent video and photos: disclose in notice, no people/mail/medications. **Block "Join a live walkthrough" until tenant consent is logged**; offer silent option. Mute button must not be relied on.
- Consent options on the notice: video with sound / silent video and photos / photos only, signed by each adult.

## Open questions (ask Ash, do not guess)
Management fee 8% vs 10% vs tiers; agent fee split when one shows and another signs; rent through HBI Hub or stay in Hemlane; "HBI Hub" vs "HBI Property Management" in headers and emails; trip fee, cancellation rules, emergency phone number.

## Data and integrations (later phases)
Stripe (test mode first), Clearview pilot job (2908 Clearview Ave), email/SMS (HBI PM number only, opted-in only, honor STOP), photo/video storage.
