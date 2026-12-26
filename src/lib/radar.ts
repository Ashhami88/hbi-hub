import type { Insight } from "@/config/market-insights";

/** First 5-digit ZIP in an address, or null. */
export function zipOf(address: string | null | undefined): string | null {
  const m = address?.match(/\b(\d{5})(?:-\d{4})?\b/);
  return m ? m[1] : null;
}

/** Items tagged with one of the owner's ZIP codes. A match means "same ZIP", nothing about distance or value impact. */
export function nearMyProperties(items: Insight[], myZips: string[]): Set<string> {
  const mine = new Set(myZips);
  return new Set(items.filter((i) => i.zips.some((z) => mine.has(z))).map((i) => i.id));
}

/** "Mar 25, 2026" from an ISO date, in a fixed zone so it never shifts a day. */
export function niceDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Whole days from an ISO date to a reference ISO date. */
export function ageInDays(iso: string, nowIso: string): number {
  const a = Date.parse(iso + "T00:00:00Z");
  const b = Date.parse(nowIso + "T00:00:00Z");
  return Math.floor((b - a) / 86_400_000);
}
