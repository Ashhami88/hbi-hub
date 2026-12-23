# Live pro map plan (map Part 2)

Status: Steps A, B and C are deployed to the protected Vercel preview. Step C shows the tenant a live, on-device location diagram and last-seen time. The founder approved sending fresh pro and home coordinates to Routes API for ETA, but `GOOGLE_MAPS_SERVER_KEY` is not configured in Vercel yet, so ETA is off. A street basemap stays off. Step D still needs a two-phone check. Fake data only.

**Why:** spec 3.4 item 3: the tenant sees "Arriving in N min", the pro's name and job, "Get ready: clear under the sink and secure pets", and Message the pro. After arrival: "<Pro> has arrived, checked in at 3:42 PM". Spec 3.1 also lists "live ETA the tenant can see" and **Navigate** on the pro's job screen. Today the tenant's Visits card shows only the name, the job, an arrive-by time and the check-in.

## How it works
1. **Pro: On my way.** After accepting, the pro's job screen gets an **On my way** button. Tapping it asks the phone for its location. The phone's own pop-up asks, and the pro must say yes. A clear line says: "Your location is shared with this job's tenant and HBI only until you check in."
2. **While driving:** the pro's location is sent about every 30 seconds, while the HBI Hub page stays open on their phone. A website can't track in the background. If the pro switches to Google Maps to navigate, sharing pauses until they come back. The screen says this plainly. **Navigate** opens Google Maps with the address.
3. **Tenant:** the Visits card shows a small map with the pro's pin and the home, plus **Arriving in about N min**, the pro's first name, the job, and the "Get ready" line. If the pro's location is more than 5 minutes old, it says "Last seen 7 min ago" instead of guessing.
4. **HBI team:** the Today feed gets "Pat is on the way to Sample Property A1 · about 12 min".
5. **Check in:** sharing stops, and every stored spot for that trip is **deleted**. Only the times stay: when they left and when they arrived. The standing meter's on-time arrival needs those.

## Rules in the database
- Only the pro who has the job can send spots, and only between On my way and check-in.
- Only that job's tenant (residents of that unit), the job's owner (see Decision B) and HBI Admin and Operations can read them.
- The latest spot only. There's no trail of where the pro drove.
- Spots are deleted at check-in or cancel, and in any case after 12 hours.

## Decisions needed
- **A. How to work out "N min":**
  - *Google driving time (recommended):* real road times. Turn on one more Google service (Routes API) for the same key. The call runs on our server, so the key gets a second, server-only version. Likely still inside the free allowance at our size.
  - *Straight-line guess:* free and simple, but often wrong in city traffic.
- **B. Does the owner see the pro on the map too?** Recommended: no. The owner already sees "Pro accepted" and "Checked in", and fewer people seeing a person's location is safer.
- **C. ATTORNEY:** tracking a 1099 contractor's location, even with consent, should be in the pro agreement. Build now behind the consent pop-up, with the legal check before launch?

## Decisions (founder, 2026-12-17)
- **A.** Google driving time (Routes API), called from our server with a second, server-only key (`GOOGLE_MAPS_SERVER_KEY` in `.env.local`, limited to the Routes API). If it fails, the screen shows "Last seen" instead of a guess.
- **B.** Tenant and HBI Admin and Operations only. The owner does not see the pro's location.
- **C.** Build now behind the phone's consent pop-up. **ATTORNEY:** the location-sharing wording in the pro agreement must be checked before any real pro uses it. Added to the launch checklist.

## Steps
- **A.** Database: trip start, the latest spot, who can read it, deleting it at check-in, plus tests. DONE: migration 040 (`start_trip`, `send_trip_spot`, `job_trip`, delete on any move off accepted, `purge_old_trip_spots` for the system); tests/db/trips.test.ts, 5 pass.
- **B.** Pro: On my way, sharing while open, Navigate. DONE: src/components/pro/OnMyWay.tsx. Checked in the browser: On my way starts the trip; blocked location shows a plain message; a position reaches the database. Phones need https for location, so the real phone check waits for the app to be online.
- **C.** Tenant: live location diagram and latest pro position, refreshed every 30 seconds while the tenant page is visible. Stale locations are labelled with the last-seen time. With a server-only key restricted to Routes API, the server requests a drive-time estimate only for a spot less than 5 minutes old, at most once every 2 minutes per trip. The diagram stays on-device; no coordinates go to a basemap. Team: an “is on the way” line in Today’s feed; the feed never includes the pro's coordinates.
- **D.** Check on phone (two test accounts at once), light and dark.
