# Map plan

Status: Part 1 done 2026-12-17. Founder checked it: "Yes, it worked". Part 2, the live pro-on-the-way map, is later. Fake data only.

**Why:** the Control center's Today tab has a "Map coming soon" box (spec: "map of properties with colored pins"). The spec also wants a live map for tenants when a pro is on the way (spec 3.4, item 3; build list item 4: "Maps and live ETA").

## There are two maps
1. **Property map (Control center → Today).** One pin per property. Green: on track. Amber: a late job. Blue: a job in progress. Tap a pin to see a card with the name, a one-line status, a status chip and **See all jobs**. For Admin and Operations.
2. **Live "pro on the way" map (Tenant home).** Shows where the pro is and "Arriving in N min". This needs the pro's phone to share its location while they drive, with the pro's OK. It's bigger and has privacy rules, so it's a later step.

## Part 1: the property map
- Each property gets a map spot (latitude and longitude). For now these are **sample spots** around Baltimore, not real addresses. When real properties are added, the spot comes from the address.
- Pin colors come from the jobs that are already in the database, so no new screens are needed to feed it.
- On a phone, the map sits full width above Needs you. On a computer it goes in the left column, where the "coming soon" box is now.
- Only HBI team members who can see jobs (Admin and Operations) see the pins. The database decides this, not the screen.

## Part 2 (later): live pro on the way
- The pro taps **On my way**, and the app asks the phone for its location. The pro must say yes.
- Their spot is shared only with that job's tenant and the HBI team, only until they check in, and is then deleted.
- The tenant sees the pin and "Arriving in N min".

## Decisions needed
- **A. Which map service?**
  - *OpenStreetMap (recommended for now):* free, with no account, card or key. It's fine for a small team map. Switching later is easy.
  - *Google Maps:* the look people know, and better driving times for Part 2. But it needs a Google Cloud account with a card on file, plus a key. There's a free monthly allowance, so it would likely cost $0 at our size.
- **B. Build which part now?** Part 1 now and Part 2 later (recommended), or both now.

## Decisions (founder, 2026-12-17)
- **A.** Google Maps. The founder makes the key; it lives only in `.env.local` (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`), limited to the app's web addresses and the Maps JavaScript API, with a budget alert. It is never pasted in chat or committed.
- **B.** The property map now; the live pro-on-the-way map later.

## Steps (Part 1)
- **A.** Database: a map spot for each property, sample spots in the seed, and a "properties for the map" action limited to Admin and Operations, plus tests. DONE 2026-12-17: `properties.map_lat` and `map_lng` (checked to be real coordinates), `map_properties()` returns each pin with its open job ids (the screen colours the pin with the shared late rule), and 4 tests pass.
- **B.** The map on Today with colored pins and the tap card, on phone and computer, light and dark. DONE 2026-12-17: Google Maps loads only with the key in `.env.local`; the browser safety rules allow Google's map sites; pins recolour when light or dark changes; a hidden list gives screen readers every pin. Pin rule tests: 5 pass.
