/**
 * TEST ONLY. Made-up property value and return numbers so the Properties screen can be tried out.
 * They are worked out from the rent the owner already has on file, never from a real valuation.
 * Every screen that shows them must say "TEST estimate". Replace with real data before launch.
 */

/** A steady number from 0 to 1 for a property id, so the sample never jumps around between visits. */
function steady(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 1000) / 1000;
}

export type SampleEstimate = { valueCents: number; lowCents: number; highCents: number; returnPct: number };

/** Sample value and return for one property. Null when there is no rent to base it on. */
export function sampleEstimate(propertyId: string, monthlyRentCents: number): SampleEstimate | null {
  if (monthlyRentCents <= 0) return null;
  const returnPct = Math.round((9.5 + steady(propertyId) * 2.5) * 10) / 10; // 9.5% to 12.0%
  const netYearly = monthlyRentCents * 12 * 0.65; // sample: 35% of rent goes to costs
  const valueCents = Math.round(netYearly / (returnPct / 100) / 500_000) * 500_000; // nearest $5,000
  return {
    valueCents,
    lowCents: Math.round((valueCents * 0.97) / 500_000) * 500_000,
    highCents: Math.round((valueCents * 1.03) / 500_000) * 500_000,
    returnPct,
  };
}

/** 12 monthly sample points ending at today's value, rising about 4.3% over the year. */
export const SAMPLE_GROWTH_PCT = 4.3;
export function sampleTrend(totalValueCents: number): number[] {
  const wiggle = [0, -0.4, 0.5, -0.2, 0.8, 0.3, 1.1, 0.9, 1.6, 1.4, 1.9, 0];
  const start = totalValueCents / (1 + SAMPLE_GROWTH_PCT / 100);
  return wiggle.map((w, i) =>
    i === wiggle.length - 1 ? totalValueCents : start + (totalValueCents - start) * (i / (wiggle.length - 1)) + start * (w / 100),
  );
}

/** "$325K" style for the sample figures. */
export function compactMoney(cents: number): string {
  const d = cents / 100;
  if (d >= 1_000_000) return `$${(d / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (d >= 1_000) return `$${Math.round(d / 1_000)}K`;
  return `$${Math.round(d)}`;
}
