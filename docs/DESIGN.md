# HBI Hub: design notes

The prototype in `prototype/` is the visual reference. Open the `.dc.html` files in a browser only if your tools can render them; otherwise read the markup for structure, text and colors. Do not copy its framework.

## Look
Black, white, and **gold** (changed from light blue on 2026-12-26 by the founder), with green and amber for status. Calm, lots of space, rounded cards. Inter font. Phones are 390 by 844 points. No emoji as icons; use a simple icon set.

## Colors (dark mode)
| Use | Value |
|---|---|
| Background | #000000 |
| Card surfaces | #0D0D0D to #1C1C1C |
| Borders | #2A2A2A |
| Primary text | #FFFFFF |
| Secondary text | #8A8A8A to #A3A3A3 |
| Accent (HBI gold) | #E8B84A |
| Good / paid / on track | green #22C55E (text #4ADE80) |
| Warning / late / review | amber #F59E0B |

## Colors (light mode)
Background white, primary text #111111, cards #F4F4F5 to #E4E4E7, borders #D4D4D8, accent gold #8A6212, green #15803D. Every screen must work in both modes; the toggle sits in the header.

## Patterns to keep
- **Splash:** HBI logo, "HBI Hub", "BY HBI PROPERTY MANAGEMENT", about two seconds.
- **Header:** small HBI logo, "HBI PROPERTY MANAGEMENT" label, role label, theme toggle.
- **Buttons:** one clear primary per screen (white on black, or gold); secondary is outlined.
- **Status chips:** small rounded labels in green, amber or gold. Always text plus color, never color alone.
- **Collapsible sections** (owner): title, count chip, one-line summary when closed, chevron.
- **Swipe cards** (owner top): horizontal snap scroll, the next card peeks in from the right.
- **Live map** (tenant, control): simple roads, pins, a pulsing gold ring for an active job.
- **Standing meter:** a short bar with labelled levels. Pros: At risk, Fair, Great, Top. Agents: At risk, Good, Great.
- **Bottom tab bar** on every side.

## Words
Plain and warm. Short sentences. Say what happens next. "Thank you for being a valued resident." Fees are always shown before money moves. Never show a tenant's or owner's private details to people who do not need them.

## Logo
A rounded mark with the letter B shaped into a house. See `prototype/SignIn.dc.html` for the version in use.

## Accessibility
Tap targets at least 44 pt. Text contrast must pass in both modes. Respect larger text sizes. Every button has a text label.
