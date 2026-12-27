import { expect, test } from "vitest";
import { baltimoreDate, blockDay, blockHours, blockTime } from "./showings";

test("block times read in Baltimore time", () => {
  // 15:00Z in December is 10 AM in Baltimore (EST).
  expect(blockTime("2026-12-19T15:00:00Z", "2026-12-19T17:30:00Z")).toBe(
    "10 AM – 12:30 PM",
  );
  expect(blockDay("2026-12-19T15:00:00Z")).toBe("Sat, Dec 19");
  expect(blockHours("2026-12-19T15:00:00Z", "2026-12-19T17:30:00Z")).toBe(
    "2.5 hr",
  );
  expect(blockHours("2026-12-19T15:00:00Z", "2026-12-19T17:00:00Z")).toBe(
    "2 hr",
  );
  // 03:00Z on the 20th is still the 19th in Baltimore.
  expect(baltimoreDate(new Date("2026-12-20T03:00:00Z"))).toBe("2026-12-19");
});

import { isLateDrop, standingLevel, weekDays } from "./showings";

test("standing levels and the 24-hour rule", () => {
  expect([
    standingLevel(100),
    standingLevel(90),
    standingLevel(80),
    standingLevel(70),
    standingLevel(60),
  ]).toEqual(["Great", "Great", "Good", "Good", "At risk"]);
  const now = new Date("2026-12-18T15:00:00Z");
  expect(isLateDrop("2026-12-19T14:00:00Z", now)).toBe(true);
  expect(isLateDrop("2026-12-19T16:00:00Z", now)).toBe(false);
  const w = weekDays(now);
  expect(w).toHaveLength(7);
  expect(w[0]).toEqual({ date: "2026-12-18", dow: "Today", num: "18", label: "Dec 18" });
  expect(w[1].dow).toBe("Sat");
});
