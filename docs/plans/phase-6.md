# Phase 6 plan: HBI team Control center

Status: APPROVED 2026-12-17 ("Yes, start Step A"). DONE 2026-12-18 (founder checked). The map waits for the Google key. Nothing here moves money.

## What's already built (Phases 2 and 5)
- **Today:** greeting, "N things need you", Needs you list (tenant reports first), jobs completed in the last 7 days, Happening now feed.
- **Jobs:** filter tiles, tenant report cards (Send to owner or Close), and these actions: Pay the pro, Refund owner, Remind owner, Cancel job, View photos, Hold payment.
- **Residents (small version):** Add a resident, invite link, Invited / Signed up / Setup done, Resend invite.
- **Roles:** only "can work jobs" is checked (Admin and Operations).

## What Phase 6 adds (spec 2.2 and 3.6)
1. **Today**
   - Property map with colored pins: green on track, amber late, blue active job. Tapping a pin shows a card with the name, a one-line status, a status chip and See all jobs. Sample properties get made-up map spots, never real addresses.
   - The three numbers:
     - **Late:** a real count.
     - **Avg rating:** from tenants' "How are we doing?" ratings.
     - **Rent paid:** shows "In Hemlane", because rent isn't in HBI Hub.
   - Happening now also shows what the team itself did (sent a notice, invited someone, closed a report).
2. **Updates**
   - Send an Announcement, Notice or Form to sign, to Everyone, one Building or One unit, with a title and message.
   - A Sent list showing "seen by 3 of 4", and for forms, "signed by 1 of 2".
3. **Residents (full)**
   - Search, and filter by property.
   - Tap a resident to see their details.
   - Fix a resident's rent or due day.
   - Mark a resident moved out; their account keeps only their own past records.
4. **Team**
   - Admin only.
   - Add a person: name, email, role. The screen shows that role's can-see and cannot-see list. Send invite.
   - A list of team members with Active or Invited.
5. **Make the four team roles real** (in the database and the server, not only the screens), with tests:
   - **Admin:** everything.
   - **Operations:** Today, Jobs, Residents. It doesn't show HBI's fee on job cards.
   - **Leasing:** Today (without job money), Updates, Residents. No jobs or disputes.
   - **Bookkeeper:** the Money tab only. No resident details, no jobs, no disputes.
6. **Late jobs:** Reassign and Call pro stay off. They wait for the running-late rules (OPEN_QUESTIONS 5).

## Steps
- **A. Roles first:** a database check for each role, plus tests proving each role sees only what spec 2.2 says.
- **B. Updates tab:** send, and the Sent list with seen and signed counts.
- **C. Team tab:** invite a team member with a role.
- **D. Residents tab, full version, and the Money tab** (Admin and Bookkeeper).
- **E. Today:** the three numbers, the team's own actions in the feed, and the Google map once the founder has the key.
- **F. Check every screen** as each of the four roles, on phone and computer, in light and dark.

## Founder's decisions (2026-12-17)
1. **Map: Google Maps.**
   - The founder makes a Google Cloud account and a Maps key. The key goes in `.env.local` and is never pasted in chat.
   - The key is limited to HBI Hub's web addresses.
   - Until the key exists, Today shows a "Map coming soon" box.
   - The map step is last, so nothing else waits on it.
2. **Live pro location: later.** Visits keep the name, arrive-by time and check-in.
3. **Email: not yet.** Keep "Copy invite link". Notices show in the app.
4. **Bookkeeper: add a Money tab.**
   - Only Admin and Bookkeeper see it.
   - It shows the test-money ledger, owner payouts and HBI fees, all marked SAMPLE until Phase 3 makes them real.
   - The Money tab is built in Step D.

## Not in this phase
- Real payments (Phase 3).
- Running-late rules.
- Push notifications.
- In-app messaging.

## Step A notes (done 2026-12-18)
- Tabs per role:
  - **Admin:** Today, Jobs, Updates, Residents, Money, Team.
  - **Operations:** Today, Jobs, Residents.
  - **Leasing:** Today, Updates, Residents.
  - **Bookkeeper:** Today, Money.
- Every team screen checks the role on the server. A blocked screen says "This screen isn't part of your role" and lists what the role can see.
- Leasing and Bookkeeper get their own simple Today, with links to their tabs and no jobs or job money.
- Database: only the owner, the assigned pro and Admin read jobs directly. Operations reads them through `team_jobs()`, which leaves out HBI's fee and the pro's share. Operations still sees what the owner pays, because disputes and refunds need it.
- New fake accounts: "Lee Leasing (test)" and "Bea Books (test)". The sign-in screen's test buttons now cover all four team roles.
- Updates, Team and Money are guarded but still say "Coming next". They are built in Steps B, C and D.
- Tests: `tests/db/team-roles.test.ts` checks, role by role, which tables each one can read, the team jobs list, and the actions each role is refused. 77 database tests and 28 quick tests pass.

## Step B notes (done 2026-12-18)
- Admin and Leasing can send. Updates > "What are you sending?" offers Announcement, Notice or Form to sign. "Who gets it?" offers Everyone, A building or One unit. Then come Title, Message and Send.
- Before anything goes out, the app asks "Send this notice to N residents?" and warns that it can't be changed or taken back. The database locks sent updates.
- Helper lines:
  - Announcements to everyone also show on the Home screen.
  - Notices: send entry visits at least 24 hours ahead.
  - Forms: use real wording only after HBI's attorney approves it.
  - Email isn't connected yet.
- The Sent list shows "seen by N of M" for announcements, plus "tapped Got it" for notices and "signed by N of M" for forms. Each send is written to the audit log.
- Recipients are current residents with an account at that address. Someone who moves in later also sees older updates for their building or unit.
- Tests: `tests/db/team-updates.test.ts` (5 tests). Test updates go to the automated test unit only.

## Step C notes (done 2026-12-18)
- The Team tab is for Admins only. It holds "+ Add a team member" (full name, email, role) and shows what the chosen role can and cannot see. Picking Admin shows a warning.
- "Send invite" makes the account and a single-use invite link. No email is sent yet: the Admin copies the link and sends it themselves. The link opens "Create your password", then the person's own Control center.
- The team list shows each person's role, the date they were added and Active or Invited. Invited people get "Resend invite", which makes a new link.
- The server asks the database whether the person asking is an Admin before it uses the secret key. Invites are written to the audit log as team.invited and team.invite_link.
- Not built yet: changing someone's role or removing them. Add this when real staff join (it is easy to add).
- Sample data: "Riley Newstaff (test)" (Leasing) was invited and signed in during the check.
- Tests: 3 new tests in `tests/db/team-roles.test.ts`. Only Admins can see the team list, and nobody can add themselves to the team.

## Step D notes (done 2026-12-18)
- **Residents (full version):**
  - Count tiles that also filter the list: All, Needs help, Invited, Signed up, Setup done.
  - A building picker, and residents grouped by building (two columns on wide screens).
  - Each card shows its checklist progress ("checklist 1 of 3: ... left"), and invited residents show "not opened yet" with Resend invite.
  - **Needs help** means stuck for more than 3 days, either invited but not signed up, or signed up but the checklist isn't finished. The rule lives in `src/config/residents.ts`, with quick tests.
- **Money (Admin and Bookkeeper):**
  - A SAMPLE banner and four numbers: Owners paid, Paid to pros, HBI fees, Held now.
  - Rent expected each month, by building, with no resident names.
  - Repair money by owner, payouts by pro (with a 1099 reminder), and the money log, newest 40.
  - Database: `money_log()` and `rent_roll()` are for money staff only.
- Rent is still collected in Hemlane, so paid and late rent and owner rent payouts aren't here. They move here if HBI Hub collects rent (OPEN_QUESTIONS 8).
- "Hemlane" now lives in `brand.ts` (`rentSystem`).
- Tests: 3 money access tests in `tests/db/team-roles.test.ts`. The Bookkeeper still reads no residents, and the rent list has no names or emails. There are also quick tests for the money sums and the resident rules.
- Found during the check: a resident named "Jim Jones" with a non-example email was added at Sample Property A1, Unit 2, outside the tests. It is flagged to the founder because of the fake-data rule.

## Step E notes (done 2026-12-18, except the map)
- **The three numbers:**
  - **Rent paid** shows "In Hemlane" and links there, because rent isn't collected in HBI Hub (OPEN_QUESTIONS 8).
  - **Avg rating** is the average of residents' star ratings of HBI from the tenant app, with how many ratings it's based on. It shows "—" until real ratings exist. The spec doesn't say whose rating it is; the founder can change this.
  - **Late** is unchanged.
- **Happening now** also lists the team's own actions, with a grey "Team" tag. For example: "Taylor paid the pro", "Lee sent an update to residents", "Taylor invited a team member". A job step the team did isn't shown twice.
- `team_activity()` and `today_numbers()` are for Admin and Operations only, and return no money amounts. Both leave out automated test runs at "Automated test property".
- **Map:** a "Map coming soon" box until the founder adds the Google Maps key to `.env.local`. Then add a pin location (latitude and longitude) for each property, and the pins and pin card.
- Tests: 2 more in `tests/db/team-roles.test.ts`, and quick tests for the action wording. 90 database tests and 34 quick tests pass.

## Step F notes (check done 2026-12-18)
- Every Control center screen, plus /tenant, /owner, /pro and /agent, was loaded as Admin, Operations, Leasing and Bookkeeper. Each role opened exactly its own tabs. The others said "This screen isn't part of your role", and no other side opened.
- HBI fee text shows only on Money, for Admin and the Bookkeeper. It never shows on Operations' Jobs.
- Checked on a phone (375 wide) and a computer (1280 wide), in light and dark mode.
- Fixes:
  - The Control center is a phone-width column even on computers, so the extra columns on Money and Residents were squeezed. They are one column now, like the other team screens.
  - "Announcement" on the Updates chips ran into its edges on small phones. The text is slightly smaller below 400 px now.
- Open, for the founder: give the Control center a wide computer layout, as the tenant web portal has? This changes existing screens, so it needs her OK.
- Tests: 90 database tests and 34 quick tests pass, and the type check and lint are clean.

## Wide Control center on computers (approved and built 2026-12-18)
- **Phones:** no change.
- **Computers (1024 px and wider):** the same layout as the tenant web portal.
  - A left menu with the role's tabs. The pill row is hidden on computers.
  - Content up to about 1120 px wide.
- **Each screen on a computer:**
  - **Today:** left column has the numbers, map and Needs you. Right column has the 7-day chart and Happening now.
  - **Jobs:** filter tiles in one row, job cards two per row.
  - **Updates:** the send form on the left, the Sent list on the right.
  - **Residents:** count tiles in one row, resident cards two per row.
  - **Money:** the four totals in one row, the cards two per row.
  - **Team:** the add form on the left, the team list on the right.
- Same colors, words and buttons, in light and dark. Each role still sees only its own tabs.
- Check: every screen as each of the four roles, at phone and computer sizes, in light and dark.

## Wide Control center notes (built 2026-12-18)
- `SideShell` takes a `menu` slot. The team layout passes a left menu (`SideMenu` with `only`) limited to the role's tabs. Phones keep the pills, which are hidden on computers.
- **Today:** two columns (numbers, map and Needs you on the left; chart and Happening now on the right).
- **Jobs:** tiles in one row, reports and job cards two per row.
- **Updates and Team:** the form on the left (stays in place while scrolling), the list on the right.
- **Residents:** five tiles in one row, cards two per row.
- **Money:** four totals in one row, cards two per row.
- Checked at 1280 px and 375 px. Each role's menu and pills match its tabs. 124 tests pass.
