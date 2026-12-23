# New lead alerts from Hemlane

Status: **Approved 2026-12-17. Simple version built (not committed):** every Hemlane email lands as "Being nurtured"; screen at /team/leads, with a Leads item in the Team menu (sketch approved 2026-12-18); inbound email service not connected yet.

**Hemlane's emails (found 2026-12-18):** they go to the HBI Properties management Gmail inbox, from donotreply@hemlane.com. Two kinds are leads: "New inquiry for <property>" (name, phone, email, maybe a comment) and "Rental Message from <property>" (name and message only). Everything else from Hemlane is ignored. Emails from the same renter about the same property join one open lead (migration 049); if that lead is finished, a new one starts. No "showing booked" or "cancelled" emails were seen, so the team marks showings by hand. Inbound email service: CloudMailin free plan recommended (2026-12-18; HBI Hub reads its "JSON normalized" format with Basic sign-in, password = LEAD_INBOUND_SECRET). Still to do: CloudMailin account, check how long it keeps emails, Gmail forwarding filter, going online.

**Why:** when someone asks about a listing on Zillow, Apartments.com and the other sites Hemlane posts to, the team should see "New lead" in HBI Hub right away, without checking Hemlane.

## How Hemlane can send leads out (checked 2026-12-17)
- **No public API, no webhooks, no Zapier app** found on Hemlane's site. (Zapier has no Hemlane page. Hemlane's help center blocked automated reading, so ask Hemlane support to confirm.)
- **Hemlane MCP** exists, but it only lets an AI assistant read the account when asked. It cannot push a lead to us the moment it arrives.
- **Hemlane sends an alert when a renter is interested.** All inquiries from every site land in Hemlane, and Hemlane emails the account holder.

**Realistic route: email forwarding.**
1. Hemlane emails the founder's inbox as it does today.
2. A Gmail filter (from Hemlane, subject like "inquiry") forwards a copy to a private HBI Hub address, e.g. `leads-<random>@<inbound service>`.
3. An inbound-email service turns that email into a web request to HBI Hub.
4. HBI Hub saves the lead and shows the alert.

**What the founder sets up:** nothing in Hemlane itself. She makes the Gmail filter (Claude gives the exact steps) and forwards one Hemlane email of each kind (see "Still needed" below) with the renter's details blacked out, so we know the layouts to read.

## What gets built (after OK)
1. **Inbound email service.** Pick one with a free tier that posts emails to a web address (for example Postmark or Cloudflare Email Routing). Claude explains the pick in two sentences before signing up; the founder makes the account.
2. **A server route** `/api/leads/inbound`. It accepts a lead only if it carries the shared secret (stored in an environment variable, never in git) and the email came from Hemlane's sending address. Anything else is dropped and logged. Repeat emails are not saved twice.
3. **A `leads` table** (migration 044 or the next free number): renter name, phone, email, which listing, the message, when it came in, status (showing booked, being nurtured, needs a person, claimed, closed with an outcome), who claimed it, and when it moved to each status. Row-level security: **only Team Admin and Team Leasing can read or change leads.** Operations, Bookkeeper, Pros, Owners, Tenants and Agents see nothing. Changes go through security-definer functions with `set search_path = ''`.
4. **Automatic sorting** (see "How a lead moves" below), plus a **"New lead" alert on the Team side** for Admin and Leasing only, raised only when a lead needs a person: a badge and a "Leads" list. This adds a new item to the Team menu, so Claude shows a sketch before changing the menu's look.
5. **Optional email or text** to the same people (see decision B).
6. **Tests** (fake data only): Admin and Leasing see leads; every other role and side sees none and cannot change them; a request without the secret is refused.

**Licensed work:** the alert only shows contact details and the renter's question. Leasing staff can call back, schedule a showing and forward. Lease terms and property features stay with licensed agents, and the lead screen says so.

## How a lead moves (automation first)
1. **Hemlane replies to the renter instantly** with showing times and how to apply. That is the nurturing; HBI Hub does not text renters.
2. **Each lead lands in HBI Hub with a status, not an alarm:**
   - **Showing booked:** the renter picked a time. No team alert; it goes to the showing schedule for the licensed agent.
   - **Being nurtured:** Hemlane has reached them, no showing yet. Sits quietly in the Leads list.
   - **Needs a person:** only now do Admin and Leasing get "New lead".
3. **A lead becomes "Needs a person" when** the renter asks a question the auto-reply can't answer, **or 1 hour passes with no showing booked**, or the renter misses or cancels a showing.
4. **Then:** one person taps "Claim" and calls within 15 minutes. If nobody claims it in 15 minutes it turns red and alerts everyone again.
5. **They mark the outcome:** showing booked, no answer, not a fit, or closed.

**Depends on Hemlane's emails:** this sorting needs Hemlane to send different emails for "asked a question", "booked a showing" and "cancelled or missed". To be confirmed from sample emails (details blacked out). If Hemlane sends only one kind, every lead starts as "Being nurtured" and moves to "Needs a person" after 1 hour unless a team member marks a showing booked.

## Decisions needed
- **A. Who gets the alert?** Admin and Leasing (suggested), or only some named people?
- **B. How?** Only in the app (simplest), plus an email, or plus a text message (texts cost a few cents each and need a texting service).
- **C. What should they do with it?** For example: tap "Claim" so others know it's taken, then call within a set time (15 minutes? 1 hour?). Should the app nudge again if nobody claims it?
- **D. Hemlane's auto-reply** to renters keeps working as it does today. Keep it on?

## Decisions (founder, 2026-12-17)
- **A.** Every Team Admin and every Team Leasing member gets the alert.
- **B.** In the app only. No email or text for now, so step 5 is skipped.
- **C.** One person taps "Claim" so the others see it's taken, then calls the renter within 15 minutes. The 15 minutes start when the lead becomes "Needs a person". If nobody claims it in time, it turns red and alerts everyone again.
- **Automation first (founder, 2026-12-17):** leads are nurtured by Hemlane's instant auto-reply (kept on, which settles D). The team is alerted only when a lead needs a person. A lead with no showing booked moves to "Needs a person" after **1 hour**.

## Gmail search (2026-12-17)
- The connected Gmail account (the info@ inbox) has **no emails sent by Hemlane**. Searches for Hemlane's sender and for inquiry or showing emails found nothing.
- What it does have: the daily "Hemlane morning leads" summaries, which an existing scheduled sweep writes by reading Hemlane in the browser and sends to the AshleyKH@ inbox. Those runs often fail when the MacBook is offline or the browser pane is hidden.
- So Hemlane's own lead emails most likely go to a different address (possibly the AshleyKH@ inbox, which isn't connected), or Hemlane's email notifications are off. To check: Hemlane's notification settings, which email they go to.
- If Hemlane sends no lead emails at all, the email intake in this plan won't work and we need another way in.

## Still needed before building
- One sample Hemlane email of each kind (question, showing booked, cancelled or missed), with the renter's name, phone and email blacked out.
- ~~The founder's OK on this whole plan.~~ Approved 2026-12-17.
- A sketch of the new "Leads" item in the Team menu, shown before the menu changes.
