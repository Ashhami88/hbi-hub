# HBI Hub: product spec

Version: December 2026. Source: the clickable prototype in `prototype/` plus decisions the founder made while designing it. Everything marked **SAMPLE** is a placeholder number or name. Everything marked **OPEN** is undecided (see `OPEN_QUESTIONS.md`). Everything marked **ATTORNEY** needs legal sign-off.

---

## 1. The idea in one paragraph
HBI Hub is an Amazon Flex style work hub for HBI Property Management: a dispatch marketplace where maintenance pros and showing agents pick available work, complete it in the field, and get tracked through review and payment. Owners approve and pay for repairs, then get 48 hours to review finished work. Tenants pay rent, report problems and sign forms in one place. The HBI team sees everything. HBI earns a management fee on rent, a middleman fee on maintenance, and fees for inspections and technology.

## 2. People and roles

### 2.1 Sides (what each person signs in as)
Sign-in screen offers: **Pro, Owner, Tenant, Agent, HBI team.** Each opens its own home screen. One person could hold more than one role later (an owner who is also a tenant); design the accounts so a person can have several roles.

### 2.2 HBI team roles
| Role | Purpose | Can see | Cannot see |
|---|---|---|---|
| Admin | Runs HBI | Everything, including payouts, fees, settings, team | Nothing hidden |
| Operations | Dispatch, chase late jobs, settle disputes | Jobs, disputes, late work, the property map, residents and invites | Payouts, HBI fees, settings, team |
| Leasing | Residents and showings support | Residents and invites, announcements and notices, showing schedules | Any money screens, job disputes |
| Bookkeeper | Books | Rent collected and late, owner payouts and statements, HBI fees | Resident details, jobs and disputes |

A phone-support virtual assistant stays **outside the app** for now. If they later get a login, they get a limited team role with no money.

### 2.3 Permission rules for the other sides
- **Owner:** only their own properties, units, residents' rent status (not private tenant details beyond what the owner needs), jobs on their properties, their payouts and statements.
- **Tenant:** only their own unit, balance, repairs, forms and announcements addressed to them.
- **Pro:** an offer shows only the area until they accept; exact address, tenant note and lockbox code appear after acceptance (lockbox code at check-in). They see their own jobs, earnings and standing.
- **Agent:** only showing blocks and their own picks, and the lease or sale fees tied to them.

## 3. Screens and behavior
Phone first, 390 pt wide. The same screens must work on the web (the tenant web portal has a desktop layout). Light and dark mode on every screen (a toggle button in the header). The **opening splash** shows only when the app is first opened (a fresh launch), not on every screen or tab change: the HBI logo, the name **HBI Hub**, and "by HBI Property Management", for about two seconds.

### 3.1 Sign in
Role picker (Pro, Owner, Tenant, Agent, HBI team), email or phone, password, forgot password, Face ID option, a line under it per role ("New pro? Apply to join the HBI network", "New owner? Get a management quote", "New tenant? Your invite comes from HBI", "New agent? Apply to show homes for HBI", "HBI team accounts are set up by HBI"). Tenants and team members get accounts by invite only.

### 3.2 Pro side
**Tabs:** Offers, Job board, Profile.

**Offers (the Flex-style flow):**
- A new job offer card: title ("Leaking kitchen faucet"), trade and unit type, timing tier chip (Urgent), **You earn $145 (SAMPLE)**, timing ("Today by 6 PM"), area only ("Hamilton · Oak Ave block"), distance, "Bring" list, an expiry countdown ("Expires in 2:00, first to accept takes it"), the timing tier legend (Urgent = same day, Standard = 3 to 5 days, Premium = next day).
- Buttons: **Decline** and **Accept $145**. Decline shows "Offer passed", the job goes back out to the network, and the next fitting offer can be shown.
- **After accept (step 1 of 3, "payment secured"):** live ETA the tenant can see, Navigate, full address, arrive-by time, tenant note, entry note (tenant has 24-hour notice; lockbox code shows at check-in), big **I'm here, check in** button. Check-in records time and reveals the lockbox code.
- **Step 2, photos:** required **before** and **after** photos; optional video walkthrough; a "quick condition check" note for other problems spotted (another network pro takes that repair, so reports stay honest). The job cannot close until both photos are in. Accepted jobs also have a text-only message thread for the tenant, assigned pro and HBI Admin/Operations.
- **Step 3, closed:** shows the amount pending, "sent to owner", payout timing ("after owner review, 48 hr max"), earnings this week, and a Back to offers button.

**Job board:** a browsable list of offers by trade and area. Some jobs are **quote jobs**: "The owner wants quotes. Set your price and send it. N others have quoted." with a price stepper and **Send quote**.

**Profile:** editable name, business or crew name, trades, general service area and short introduction; account email remains private. Shows HBI-managed License checked, Insured and Background check badges, plus approved job count and scores after 5 completed jobs. The HBI Network shows the public work details to owners. The required portfolio and **standing meter** (see 4.4) remain future work. Metrics: on-time arrival, jobs completed, rating, late cancels in the last 30 days. New pros show "New to HBI" until 5 completed jobs.

### 3.3 Owner side
**Tabs:** Home, Request, Reports (no Repairs tab; repairs live under Request). Plan chip in the header (Standard or Premium). Theme toggle.

The shared header has a notification bell for unread repair messages and status changes. Message alerts go to the tenant, assigned pro and HBI Admin/Operations; status alerts go to the job participants. These are in-app only; email, SMS and push delivery are not configured.

**Home, top to bottom:**
1. Greeting "Welcome back, <owner first name>" and a line like "3 things need you today" (a live count).
2. **+ Request repair** button at the top right.
3. **Swipe cards** (horizontal, snapping, next card peeks): Next payout (amount and date, "after fees"), Rent this month (collected of expected, late count, progress bar), Occupancy ("3 of 3 rented"; flips to amber "1 vacant, 12 days" when a unit is empty), Coming up (lease ending in N days, next inspection or walkthrough date).
4. A small label NEEDS YOU, then **collapsible sections**. Each header shows a title, a count chip, a one-line summary when collapsed, and a chevron:
   - **Pending approval:** work that must be paid before it starts. "Approve and pay $95". After paying: "Paid. A pro can start now." Note: canceling after the pro is on the way costs a trip fee.
   - **Under review:** finished work with photos. **47 hr left. No response counts as approval.** Buttons: **Approve** (pro gets paid) and **Report a problem** (pick a reason, add a photo, **Send to HBI**; payment goes on hold, the pro gets one chance to fix it, HBI makes the final call).
   - **Rent alerts:** for example "Elm St rent is 3 days late. HBI reached the tenant today."
   - **My properties:** property cards with units and rent status chips (Paid, Processing, Late N days).
   - **Settings:** the **auto-approve limit** (stepper in $25 steps, default $75): jobs up to this amount are charged and start without waiting for the owner.
5. Default open: Pending approval, Under review, Rent alerts. Default closed: My properties, Settings.

**Request a repair (3 steps then confirm):**
- Step 1, What needs fixing: pick the property or unit, pick the issue (Leak, No heat, Lock, Appliance, Electrical, Other).
- Step 2, How fast: Urgent (same day, every plan), Standard (3 to 5 days, included in plan), Premium (next day, on everything, Premium plan).
- Step 3, Who does it: **Open call**, **Pick a pro** (from pros who have worked with this owner), **Take bids** (choose from quotes), **Name the price** (owner sets a price with a stepper).
- Send request, then a tracker: Request sent, Pro accepted (owner sees who and their portfolio), Pro checked in (tenant tracks the ETA), Before and after photos sent to owner, Job closed (cost on the statement).

**Reports:**
- **Walkthrough:** join a **live walkthrough** with the HBI inspector (LIVE badge, End walkthrough), or play a recorded walkthrough video, with condition notes. **ATTORNEY:** recording rules apply (see section 7).
- **Monthly statement:** payout figure and line items.
- **Year-end tax package:** shown as "Coming".

### 3.4 Tenant side
**Tabs:** Home, Repairs, Updates.

**Home, top to bottom:** header (logo, "HBI PROPERTY MANAGEMENT", "Tenant", unit pill, light/dark) then:
1. "Hi, <full name>" and "Thank you for being a valued resident."
2. **Balance card:** amount (or "You currently have a zero balance"), **Pay rent**, due line, **Payment history**.
3. **Visits and live map:** a pro on the way shows **Arriving in N min**, the pro's name and job, "Get ready: clear under the sink and secure pets", Message the pro. After arrival it shows "<Pro> has arrived, checked in at 3:42 PM" and later the before and after photos. With no visit: "No visits scheduled. The map appears here when a pro is on the way."
4. **Open repair:** status chip ("Waiting on owner") and **Report a new problem**.
5. **Forms to sign** (for example the pet addendum, "Sign now").
6. **HBI announcements** with See all.
7. **Emergency:** Call HBI, with the rule "Fire or gas: call 911 first". The HBI emergency number is **OPEN**.
8. **How are we doing?** 1 to 5 rating plus an optional comment, then a thank-you.

**Rent:** shows balance, month due, **Pay with** (payment method), any fee shown before paying, **Pay $1,300 (SAMPLE)**, then "Payment submitted ... shows as Processing until the money clears." History list. **OPEN:** whether rent is collected inside HBI Hub or by a partner (see 6.3).

**Repairs:** repair history list (tap an order to see what was done, notes, before and after photos, and **This problem came back** which links a new request to the earlier order). A booked repair has a private message thread shared with its assigned pro and HBI Admin/Operations. Phone numbers and entry codes are blocked. **Report a problem:** "What's wrong?" choices, "Tell us more", photo or video, **Send to HBI**, then "Request received, ticket number, you'll get 24-hour notice, then a live map and ETA".

**Updates:** notices and forms from HBI. Needs-your-signature list; notices (for example "Scheduled visit: smoke detector check" with **Got it** to confirm seen); optional push or email for official notices; form screen with the full text, an "I read this form and agree to sign it electronically" checkbox, **type your full name** to sign, then "Signed <date>, a copy stays here". **ATTORNEY:** e-signature must meet the Maryland and federal e-signature rules.

### 3.5 Agent side (showing blocks)
Header "Showing blocks". Top card: **This week** (blocks picked, hours picked), the rule "You are paid when a unit rents or a sale closes, not for showing time", and a **standing meter** (Great, Good, At risk). A week strip (today through six days ahead) with a small "N set" under days with picks. **Open showing blocks** for the chosen day: time range, property and hours, and the fee **if it rents (SAMPLE $450 or $500)**, an optional "Hard to rent: +$100 bonus" tag, spots left, **Pick up**. **My blocks:** each pick with the date, time, property, fee if it rents, and **Drop**. A drop more than 24 hours before the start is free. A drop inside 24 hours is labelled "lowers standing" and lowers the standing meter. Footer: fees are paid after the lease is signed and first month rent clears (**SAMPLE**), licensed agents are paid **through HBI's broker**, independent contractor, 1099 at $2,000 or more. **ATTORNEY and BROKER:** how fees flow and who gets paid when one agent shows and another signs the tenant (**OPEN**).

### 3.6 HBI team: Control center
**Tabs:** Today, Jobs, Updates, Residents, Team.

- **Today:** greeting and live count; **map of properties** with colored pins (green on track, amber late, blue active job); tapping a pin shows a card (name, one-line status, status chip, See all jobs); three numbers (Rent paid %, Avg rating, Late count); **Needs you** (open items with one action button each); jobs completed last 7 days chart; **Happening now** feed (live pro ETA, approvals, and the team's own actions).
- **Jobs:** filter tiles with counts (Waiting on owner, In 48 hr review, Disputes, Late). Each job card includes a private message thread for the tenant, assigned pro and HBI Admin/Operations, plus two actions by kind: Dispute: **Pay the pro** or **Refund owner**. Late: **Reassign** (sends back to the network) or **Call pro**. Waiting on owner: **Remind owner** or **Cancel job**. In review: **View photos** or **Hold payment**. Each action records a result.
- **Updates:** send an **Announcement**, **Notice** or **Form to sign** to **Everyone**, **a Building**, or **One unit**, with title and message. Announcements to everyone also show on every tenant home screen. A Sent list shows delivery ("seen by 3 of 4").
- **Residents:** **Add a resident** (full name, email, property and unit, monthly rent, due day) then **Send invite**. List with status Invited, Signed up, Setup done; "not opened yet"; **Resend invite**.
- **Team:** add a person, pick a role, see that role's can and cannot see list, send invite. List of team members with Active or Invited.
- **Money (Admin and Bookkeeper):** overview period selector (this month to date, last month, last 90 days, all dates) with exact period totals for owner funds held, HBI fees, pro payouts, refunds, trip fees and held balance at period end. Filter the locked money log by money in/out and entry type; search by job, property, owner or pro; export matching entries as CSV. Owner payments are held funds, separate from HBI income. This sample ledger is not a bank reconciliation; activity list/CSV are limited to the newest 2,000 entries loaded.

### 3.7 HBI Network (vetted pros, shown to owners and the team)
A list of pros rated by landlords and property managers who actually hired them, with a trade filter (All, Handyman, Plumbing, Electrical, and so on). A pro card: name, trade, area, rating, "Hired by N landlords and managers", checks (License, Insurance, Background checked), stats (Would hire again %, On time %, HBI jobs). **New to HBI** (fewer than 5 HBI jobs) shows only job count, and "Scores show after 5 completed jobs". Reviews show who wrote it (for example "Property manager, 40 units"), the text, and a **Verified HBI job** tag. **Request this pro** sends a request; the owner sees the answer in the **Request** tab, in the tracker for that repair (owners have no Repairs tab; Repairs is a tenant tab). The prototype's Network screen says "under Repairs"; treat that as the Request tab. Only **verified HBI jobs** may produce reviews. Visibility of standing to owners is decided: owners see ratings, on-time and would-hire-again, and the New to HBI label.

### 3.8 Onboarding and web portal
1. HBI team adds a resident and sends the invite (3.6).
2. **Invite email:** subject "Welcome to your new home portal", greeting, **Create my password**, then "Download the app" or "Open the web portal". The link is single-use and personal.
3. **Startup checklist** after first sign-in (for example confirm details, add a payment method, turn on notices, see the emergency number). HBI sees who finished and who needs help.
4. **Web portal** for tenants: same content as the app on a wide layout, with a left or top menu (Home, Repairs, Payments, Updates, Documents).
Later: tenants customizing their own dashboard (**OPEN**, not for version 1).

## 4. Business rules

### 4.1 Repair money flow
1. Owner requests a repair (or it is auto-approved under the limit).
2. Owner **approves and pays before work starts**. The money is **held** by the payment provider, not paid to the pro yet. The pro sees "payment secured".
3. Pro does the job, adds before and after photos, closes it.
4. Owner has **48 hours to review**. **No response counts as approval.** The owner can approve early, or **report a problem** with a reason and a photo.
5. Approve (or timeout): the pro is paid and HBI's fee is kept. Report a problem: the money stays held, the pro gets one chance to fix it, **HBI decides** (Pay the pro, or Refund owner).
6. **Cancellations (Phase 2 scope):** owner cancels before a pro accepts: free, full refund. Owner cancels after a pro accepted: a **trip fee** applies, stored as a setting that defaults to $0 until the founder sets the amount. **Not built until decided (see OPEN_QUESTIONS 5):** pro cancellations, running late, urgent reposts and the standing penalties tied to them. Keep the data fields (late cancel count) so they can be added later without a rebuild.
7. Owners can set an **auto-approve limit**.

### 4.2 Timing tiers
Urgent: same day, every plan. Standard: 3 to 5 days, included. Premium: next day, on everything, Premium plan.

### 4.3 How HBI earns (founder's model, rates not final)
- Management fee on rent: **8 to 10 percent** (OPEN: one rate or two tiers matching Standard and Premium plans).
- **Middleman fee** on maintenance, built into the job price the owner pays.
- **Inspection fee:** built into the owner's monthly fee, or a quarterly walkthrough and technology charge (OPEN).
- Showing agents are paid per lease or sale through HBI's broker.
- Low payroll. Pros and agents are on-call contractors. Only phone and leasing support may be hourly, and phone support is outsourced for now.
Fees must be **shown before the owner pays** and described in the management agreement. **ATTORNEY.**

### 4.4 Standing meter (pros and agents)
Two meters, one idea. **Pros use four levels: At risk, Fair, Great, Top.** **Agents use three levels: At risk, Good, Great** (as on the prototype's showing blocks screen); the early-access perks below apply to pros only. Store standing as a number and map it to the labels per role, so the levels can change later.

Pro levels and perks: Higher standing gets better offers and earlier access: Top gets new offers 15 minutes early, Great gets 5 minutes early, Fair sees offers when they open to all, At risk gets no owner picks. Inputs: on-time arrival, jobs completed, rating, late cancels in the last 30 days (pros); late drops inside 24 hours (agents). New people show "New to HBI". Exact formulas are **OPEN**; start simple and show the inputs.

### 4.5 Notices and entry
Tenants get **24-hour notice** before a pro visits. Announcements and notices appear in the app and optionally by email or push. Forms need a typed-name e-signature.

## 5. Data objects (starting point; refine in the plan)
`User` (many roles), `Role`, `TeamMember` (team role), `Owner`, `Property`, `Unit`, `Resident` and `Lease` (rent amount, due day), `ResidentInvite` (status), `RentCharge` and `RentPayment`, `Job` (status, kind, tier, price, property, unit), `JobOffer` and `Quote` and `Bid`, `JobEvent` (check-in, photos, close), `Photo` and `Video`, `ReviewWindow` (48 hour timer), `ProblemReport`, `Payment` (hold, release, refund, fee), `Payout`, `Statement`, `ProProfile` (trades, license, insurance, background check, portfolio), `Standing`, `NetworkReview` (verified job only), `Announcement`, `Notice`, `Form` and `Signature`, `Feedback`, `ShowingBlock` and `BlockPick`, `LeasingFee`, `AuditLog`, `JobMessage`.

## 6. Integrations
1. **Payments:** a provider that supports holding funds, splitting between owner, pro and HBI, refunds, contractor onboarding and 1099 reporting (Stripe Connect is the working assumption).
2. **Rent collection:** **OPEN.** Option A: keep rent in an existing property management system (Hemlane) and link out from "Pay rent". Option B: collect rent inside HBI Hub. **ATTORNEY:** collecting rent for owners is regulated; confirm how it is held.
3. **Email and push** for invites, notices, approvals and reminders.
4. **Maps and live ETA** for the pro-on-the-way view.
5. **E-signature** built in (typed name plus timestamp plus audit) unless the attorney requires more.
6. **Background, license and insurance checks** for pros: manual upload and review in version 1, a provider later.

## 7. Legal and safety notes (from research; not legal advice; ATTORNEY confirms)
- **Recording:** Maryland requires **all-party consent** for audio recording. Residents must be told in advance when an inspector will be recording, and consent captured before audio recording. Photos for work are generally fine. A recording-consent step is **not built yet** and is required before any live walkthrough with audio or video.
- **Entry:** 24-hour notice to the tenant.
- **Home improvement work** may need a Maryland Home Improvement Commission license; pros' licenses must be verified.
- **Rent collection and leasing** are brokerage activities that need a license under a broker. Referral fees go only to licensees. Unlicensed people may answer calls, schedule and forward, but must not show property, discuss lease terms or property features, or collect money.
- **Contractors versus employees:** Maryland uses a three-part test for who is an independent contractor. Pros, agents and any block-picking staff must be reviewed by an employment attorney.
- **Taxes:** HBI sends contractors a 1099 when payments reach the federal threshold (**$2,000 for payments made in 2026**; confirm each year).
- **Money handling:** how owner money and held repair payments are held (trust or escrow account, the payment provider's hold, or both) needs attorney and accountant sign-off before launch.
- **Management agreement:** an attorney reviews the agreement that explains fees, mark-ups, auto-approve and the 48-hour review.

## 8. Not in version 1
Tenants customizing their dashboard, native iPhone and Android store apps (the installable web app comes first), a phone-support login, automated background-check provider, in-app calling, year-end tax package (shown as Coming), AI features.
