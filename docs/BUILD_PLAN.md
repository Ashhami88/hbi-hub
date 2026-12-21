# HBI Hub — Build Plan
Each phase ends with a "done when" check, a commit, and a deploy to the VPS.

1. **Foundation:** Next.js app, Postgres, `.env`, GitHub, VPS deploy with HTTPS. *Done when:* a "HBI Hub" page loads at the real domain.
2. **Sign-in, five roles, test users.** Test-user shortcut buttons. *Done when:* each role lands on its own home.
3. **Repair loop with fake money:** owner requests, pro accepts, check-in, before/after photos, owner approves.
4. **Stripe test mode.** Real money only for one pilot job at Clearview, after attorney review.
5. **Tenant side:** rent, repairs, notices, forms and e-sign.
6. **Control center** and Team roles.
7. **Agents (Showing Blocks) and Network.**
8. **Recording consent step** and entry notices.
9. **Security review** before any real owner/tenant data.

Rules: plan before building each phase; one feature per session; fake data until phase 9; nightly backups of database and VPS.
