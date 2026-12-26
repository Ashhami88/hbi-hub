import { describe, expect, it } from "vitest";
import { parseDollars, repairsPaidInYear, summarize } from "./financials";

const fin = {
  purchase_price_cents: null,
  purchase_date: null,
  mortgage_balance_cents: 20_000_000,
  est_value_cents: 32_500_000,
  est_value_as_of: "2026-12-01",
  est_value_source: "Owner entered",
  other_costs_yearly_cents: 600_000,
};

describe("summarize", () => {
  it("works out equity and expenses from entered numbers", () => {
    const s = summarize({ rentCents: 370_000, fin, repairsYearCents: 10_450 });
    expect(s.yearlyRentCents).toBe(4_440_000);
    expect(s.equityCents).toBe(12_500_000);
    expect(s.expensesYearCents).toBe(610_450);
  });
  it("leaves equity empty when value or mortgage is missing", () => {
    expect(summarize({ rentCents: 0, fin: { ...fin, mortgage_balance_cents: null }, repairsYearCents: 0 }).equityCents).toBeNull();
    expect(summarize({ rentCents: 0, fin: null, repairsYearCents: 0 }).valueCents).toBeNull();
  });
});

describe("parseDollars", () => {
  it("reads dollars into cents", () => {
    expect(parseDollars("$325,000")).toBe(32_500_000);
    expect(parseDollars("1850.5")).toBe(185_050);
    expect(parseDollars("  ")).toBeNull();
    expect(parseDollars("abc")).toBe("bad");
    expect(parseDollars("-5")).toBe("bad");
  });
});

describe("repairsPaidInYear", () => {
  it("counts only approved jobs reviewed that year", () => {
    const jobs = [
      { status: "approved", reviewed_at: "2026-06-01T12:00:00Z", total_cents: 10_450 },
      { status: "approved", reviewed_at: "2025-06-01T12:00:00Z", total_cents: 5_000 },
      { status: "in_review", reviewed_at: null, total_cents: 9_999 },
    ];
    expect(repairsPaidInYear(jobs, 2026)).toBe(10_450);
  });
});
