# Job board plan (Phase 2, second part)

Status: DONE 2026-12-17. Founder checked it: "Yes, it worked". Fake money only.

**Why:** Phase 2 built Offers, but the Job board tab is still an empty placeholder. The owner's "Take bids" choice (spec 3.2, step 3) was also left for later.

**Done when:**
- A pro can browse every open job on the Job board, filter it, and accept a job or send a quote.
- An owner can ask for quotes, see them, pick one and pay (fake).
- The whole loop runs on to the 48-hour review like any other job.

## Part 1: the Job board (pro side, spec 3.1, prototype Main "Pick your offers")
1. Header: "Pick your offers · Tap any offer to see the details".
2. Filters: All, Today, This week. Plus a trade filter (the pro's trades), as the spec asks for browsing by trade.
3. Two groups:
   - **Just for you:** an owner picked you (Request this pro), shown in the accent color.
   - **Open near you:** first to accept.
4. Each card shows the title, when, the area and block (never the exact address), the pay or "Quote", and a tag: Set price, You set price, Yours, or Quote sent.
5. Tapping a card opens a details panel with what's needed, "Exact address shows once the job is yours", then:
   - **Set-price job:** "You earn $X" and **Accept $X**, the same database action as Offers today.
   - **Quote job:** "The owner wants quotes. Set your price and send it. N others have quoted.", a − / + price stepper in $10 steps, and **Send quote**.
6. Offers stays as it is today. The board is the browse-everything view.

## Part 2: quotes (owner side, spec 3.2)
1. Request step 3 gets a fourth choice, **Take bids**, next to Open call and Name the price. This is a change to an existing screen; the look follows the prototype.
2. A quote job goes out to fitting pros with no price. Pros send quotes (one each, which they can change until the owner picks).
3. The owner's tracker shows the quotes: price, the pro's name, rating and checks from the HBI Network, plus **Pick this quote**. (**Decision D**)
4. Picking one shows the total (the quote plus HBI's fee line, 10% test value) and then **Approve and pay** (fake), just like today. The job then belongs to that pro; other quotes are closed and those pros are told "The owner picked another quote".
5. If no one quotes in time, the owner can switch it to an open call or name a price.

## Rules in the database (as always)
- A pro sees quote jobs only for their trades, by area, never the address.
- A pro can't see other pros' prices, only how many quotes there are.
- Only the job's owner sees the quotes and picks one.
- Quote amounts: $25 to $5,000, whole dollars. Every quote, change and pick is written to the activity log; the money steps use the same fake ledger.

## Decisions (founder, 2026-12-18)
- **A.** The owner pays after picking a quote.
- **B.** Quotes stay open 24 hours (a test value). The owner can pick sooner.
- **C.** Filters: All, Today and This week, plus a trade filter.
- **D.** Each quote shows the pro's name, Network rating and checks. This answers OPEN_QUESTIONS "Do owners see the pro's name…" for quote jobs.

## Steps
- **A.** Database: quotes table, the Take bids route, send quote, pick quote, plus tests.
- **B.** Job board screen for pros. DONE 2026-12-17. Notes: Today = due today (Urgent), This week = due within 7 days, using the timing tier. The trade filter is by job type for now, because pros' trades (Plumbing, Handyman…) aren't yet linked to job types (Leak, Lock…); offers go to every pro. Open question for the founder.
- **C.** Owner: Take bids in Request, the quotes card in the tracker, pick and pay. DONE 2026-12-17. Also: pros see "Your quotes" (picked, or the owner picked another) under the board. No pop-up notices yet: quotes show on the job's page, which checks again every 30 seconds.
- **D.** Check as owner and pro, on phone and computer, light and dark. DONE 2026-12-17: all 115 database tests and 42 quick tests pass; screens checked in dark and light, phone and computer width.
