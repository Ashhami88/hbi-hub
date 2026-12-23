import { describe, expect, test } from "vitest";
import { boardTag, clampQuote, matchesWhen, type BoardJob } from "./board";

const job = (o: Partial<BoardJob>): BoardJob => ({
  job_id: "x",
  job_no: 1001,
  kind: "set",
  title: "Leak",
  issue: "leak",
  tier: "standard",
  pro_amount_cents: 14500,
  area: "Sample area",
  for_you: false,
  quote_count: 0,
  my_quote_cents: null,
  posted_at: "2026-12-17T15:00:00Z",
  closes_at: null,
  test_place: false,
  ...o,
});
const now = new Date("2026-12-17T18:00:00Z");

describe("Job board", () => {
  test("Today keeps same-day work, This week keeps the rest of the week", () => {
    expect(matchesWhen(job({ tier: "urgent" }), "today", now)).toBe(true);
    expect(matchesWhen(job({ tier: "standard" }), "today", now)).toBe(false);
    expect(matchesWhen(job({ tier: "standard" }), "week", now)).toBe(true);
    expect(matchesWhen(job({ tier: "standard" }), "all", now)).toBe(true);
  });
  test("tags", () => {
    expect(boardTag(job({}))).toBe("Set price");
    expect(boardTag(job({ for_you: true }))).toBe("Yours");
    expect(boardTag(job({ kind: "quote" }))).toBe("Quote");
    expect(boardTag(job({ kind: "quote", my_quote_cents: 9000 }))).toBe(
      "Quote sent",
    );
  });
  test("quotes stay between $25 and $5,000 in whole dollars", () => {
    expect(clampQuote(1000)).toBe(2500);
    expect(clampQuote(999999)).toBe(500000);
    expect(clampQuote(12345)).toBe(12300);
  });
});
