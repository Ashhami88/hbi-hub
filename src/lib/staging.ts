/**
 * Staging test copy (docs/STAGING.md): a separate private copy of the app on the
 * HBI server, wired to its OWN test database, where the one-click fake test
 * sign-in works from a phone. It is switched on only by STAGING_TEST_MODE=true,
 * which is set on that server copy and never on the live app (Vercel).
 */
export const isStagingTest = process.env.STAGING_TEST_MODE === "true";

/** The one-click fake-account sign-in is allowed here: on a dev computer, or the staging copy. */
export const testSignInAllowed =
  process.env.NODE_ENV === "development" || isStagingTest;
