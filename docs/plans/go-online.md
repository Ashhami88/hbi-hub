# Put HBI Hub online (private preview)

Status: Online 2026-12-17 at https://hbi-hub-seven.vercel.app (Vercel team HBI, Pro). The preview still needs the production Supabase URL settings, allowed Google key websites, the server-only Routes key for ETA, and the partner's invite. Fake data only; test money only.

**Why:** the founder wants her partner to look at the app on their own phone or computer. Today it runs only on her computer. An online (https) address also lets phones share location for the live map.

## What changes
1. **A web address**, e.g. `hbi-hub.vercel.app`, on a hosting service. The production build passes today (`next build`, 2026-12-17).
2. **Settings copied to the host** from `.env.local`, never into git or chat: the Supabase address and keys, the browser Google Maps key, the server-only Routes key restricted to Routes API, and `APP_URL` set to the new address. The Supabase password and test-account password stay on this computer.
3. **Supabase sign-in links** point at the new address (Supabase dashboard: Authentication, then URL Configuration). This is a Supabase setting, so it needs the founder's OK. It is also on the security review's launch list.
4. **Google Maps key:** add the new address to its allowed websites.
5. **The partner signs in with their own account.** The test-account dropdown stays hidden online (security review). HBI sends the partner an invite from the Control center or `npm run invite`.
6. **Install like an app:** on a phone, Share, then Add to Home Screen. App Store and Google Play wait for launch.

## Still true online
Fake data only. Stripe stays off or in test mode. The security review's pre-launch items (wrong-password limit, Supabase password settings) still come before any real person's data.

## Decisions needed
- **A. Host:** Vercel (made by the team behind Next.js, the tool this app is built with) or another host.
- **B. How the code gets there:** straight from this computer (GitHub stays on hold) or through GitHub.
- **C. What the partner sees:** a Team: Admin account (sees all of it), or one account per side.

## Decisions (founder, 2026-12-17)
- **A.** Vercel Pro ($20 a month). The founder makes the account and picks the plan herself.
- **B.** Straight from this computer with the Vercel command-line tool (`npx vercel`). GitHub stays on hold.
- **C.** The partner gets a Team: Admin account, invited once the site is up.

## Steps
1. Founder: makes the Vercel account (Pro) and signs this computer in (`npx vercel login`).
2. Claude: links the project, copies the settings to Vercel without showing them, and puts it online.
3. Founder (with Claude's steps): Supabase URL settings and the Google key's allowed websites.
4. Claude: checks the live site on a computer and a phone, then invites the partner.

## Done 2026-12-17
- Linked with `vercel link`, project `hbi-hub`. Settings copied without showing them: the Supabase URL, publishable key and secret key, the Google Maps key (public by design, limited by website) and `APP_URL`. Not copied: the Supabase database password and the test-account password.
- `.vercelignore` keeps settings files, `prototype/` and temp scripts out of the upload.
- The live sign-in page loads with no browser errors, and the test-account dropdown is hidden.
- To update the live site: `npx vercel deploy --prod --yes --scope hbi6`.
