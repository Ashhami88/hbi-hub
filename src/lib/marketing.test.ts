import { describe, expect, it } from "vitest";
import { barPercent, dueLabel, fmt, shortDay, todayIso } from "@/lib/marketing";

describe("marketing helpers", () => {
  it("formats plain dates without shifting the day", () => {
    expect(shortDay("2026-12-31")).toBe("Dec 31");
    expect(shortDay("2027-01-02")).toBe("Jan 2");
  });
  it("labels due dates in Baltimore time", () => {
    const now = new Date("2026-12-31T03:00:00Z"); // still Dec 30 evening in Baltimore
    expect(todayIso(now)).toBe("2026-12-30");
    expect(dueLabel("2026-12-30", now)).toBe("Today");
    expect(dueLabel("2026-12-29", now)).toBe("Overdue");
    expect(dueLabel("2027-01-03", now)).toBe("Jan 3");
    expect(dueLabel(null, now)).toBe("");
  });
  it("scales bars", () => {
    expect(barPercent(0, 100)).toBe(0);
    expect(barPercent(100, 100)).toBe(100);
    expect(barPercent(1, 1000)).toBe(6);
    expect(barPercent(5, 0)).toBe(0);
  });
  it("adds thousands commas", () => {
    expect(fmt(12430)).toBe("12,430");
  });
});
