/** Showing blocks (spec 3.5). Times show in Baltimore time. Fees are SAMPLE. */
const TZ = "America/New_York";

/** Test values until the founder sets real ones. */
export const showingDefaults = { feeCents: 45000, bonusCents: 10000, spots: 2 };

/** "Fri, Dec 19" */
export const blockDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  });

/** "10 AM – 12:30 PM" */
export function blockTime(startIso: string, endIso: string) {
  const t = (iso: string) => {
    const s = new Date(iso).toLocaleTimeString("en-US", {
      timeZone: TZ,
      hour: "numeric",
      minute: "2-digit",
    });
    return s.replace(":00", "");
  };
  return `${t(startIso)} – ${t(endIso)}`;
}

/** "2.5 hr" */
export function blockHours(startIso: string, endIso: string) {
  const h =
    (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3_600_000;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
}

/** Baltimore calendar date "2026-12-19", for grouping and the date picker. */
export const baltimoreDate = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: TZ });

/** Standing (spec 4.4, OPEN_QUESTIONS 7). Test values: score 100, minus 10 per late drop in 90 days. */
export const standingRule = {
  start: 100,
  perLateDrop: 10,
  days: 90,
  great: 90,
  good: 70,
};
export type StandingLevel = "Great" | "Good" | "At risk";
export function standingLevel(score: number): StandingLevel {
  return score >= standingRule.great
    ? "Great"
    : score >= standingRule.good
      ? "Good"
      : "At risk";
}

/** A drop is "late" inside 24 hours of the start. */
export const isLateDrop = (startIso: string, now: Date) =>
  new Date(startIso).getTime() - now.getTime() < 24 * 3_600_000;

/** Today plus the next six days, as Baltimore dates. */
export function weekDays(now: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() + i * 86_400_000);
    return {
      date: baltimoreDate(d),
      dow:
        i === 0
          ? "Today"
          : d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }),
      num: d.toLocaleDateString("en-US", { timeZone: TZ, day: "numeric" }),
      label: d.toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" }),
    };
  });
}
