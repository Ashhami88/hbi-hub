/**
 * Every piece of brand text lives here, so a naming change is a one-line edit.
 *
 * Current rule (OPEN_QUESTIONS 11, until the founder decides):
 * - The splash, sign-in and app name say "HBI Hub".
 * - Screen headers keep "HBI PROPERTY MANAGEMENT".
 */
export const brand = {
  /** The app's name: splash, sign-in, browser tab, installed app. */
  appName: "HBI Hub",
  /** The company's name, written normally. */
  companyName: "HBI Property Management",
  /** Small uppercase label in every screen header. */
  headerLabel: "HBI PROPERTY MANAGEMENT",
  /** Line under the app name on the splash. */
  splashTagline: "BY HBI PROPERTY MANAGEMENT",
  /** One-line description for the browser and app stores. */
  description: "One hub for pros, owners, tenants and agents",
  /** How long the opening splash stays up, in milliseconds (about two seconds). */
  splashMs: 2000,
  /**
   * HBI's emergency phone number for the tenant emergency card (OPEN_QUESTIONS 9).
   * null until the founder gives it; the card then says it's coming soon.
   * Write it the way a phone dials it, e.g. "+14105550100".
   */
  emergencyPhone: null as string | null,
  /**
   * "On my way" location sharing. OFF until the location-sharing privacy and legal
   * review is done (founder decision 2026-12-26). While off, no screen shows it and
   * the server refuses trip and location updates.
   */
  tripSharingEnabled: false,
  /** Where tenants pay rent for now (OPEN_QUESTIONS 8: stays in Hemlane). */
  rentPayUrl: "https://www.hemlane.com/",
  rentPayLabel: "Pay rent in Hemlane",
  rentSystem: "Hemlane",
} as const;
