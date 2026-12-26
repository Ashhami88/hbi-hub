import { describe, expect, it } from "vitest";
import { compactMoney, sampleEstimate, sampleTrend } from "./sample-estimates";

describe("sample estimates (TEST only)", () => {
  it("returns nothing without rent", () => {
    expect(sampleEstimate("a", 0)).toBeNull();
  });
  it("is steady for the same property and stays in range", () => {
    const a = sampleEstimate("prop-1", 370_000)!;
    const b = sampleEstimate("prop-1", 370_000)!;
    expect(a).toEqual(b);
    expect(a.returnPct).toBeGreaterThanOrEqual(9.5);
    expect(a.returnPct).toBeLessThanOrEqual(12);
    expect(a.lowCents).toBeLessThan(a.valueCents);
    expect(a.highCents).toBeGreaterThan(a.valueCents);
  });
  it("trend has 12 points and ends at the current value", () => {
    const t = sampleTrend(100_000_000);
    expect(t).toHaveLength(12);
    expect(t[11]).toBe(100_000_000);
    expect(t[0]).toBeLessThan(t[11]);
  });
  it("formats compact money", () => {
    expect(compactMoney(32_500_000)).toBe("$325K");
    expect(compactMoney(128_500_000)).toBe("$1.29M");
  });
});
