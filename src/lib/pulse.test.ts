import { describe, expect, it } from "vitest";
import { pulseCounts, pulseLines } from "./pulse";

const now = new Date("2026-12-15T15:00:00Z");
const job = (status: string, reviewed_at: string | null = null) =>
  ({ status, reviewed_at, closed_at: null }) as never;

describe("pulse", () => {
  it("counts each status once", () => {
    const c = pulseCounts(
      [job("awaiting_payment"), job("accepted"), job("open"), job("in_review"), job("disputed"), job("cancelled")],
      now,
    );
    expect(c).toEqual({ needsApproval: 1, inProgress: 2, inReview: 1, onHold: 1, completedThisMonth: 0 });
  });
  it("counts only this month's approved repairs", () => {
    const c = pulseCounts(
      [job("approved", "2026-12-03T12:00:00Z"), job("approved", "2026-11-28T12:00:00Z"), job("refunded", "2026-12-04T12:00:00Z")],
      now,
    );
    expect(c.completedThisMonth).toBe(1);
  });
  it("says zero plainly and never invents anything", () => {
    expect(pulseLines(pulseCounts([], now))).toEqual(["0 repairs completed this month"]);
  });
  it("orders what needs the owner first", () => {
    const l = pulseLines(pulseCounts([job("awaiting_payment"), job("accepted")], now));
    expect(l[0]).toBe("1 repair needs your approval");
    expect(l[1]).toBe("1 repair in progress");
  });
});
