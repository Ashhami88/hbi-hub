import { describe, expect, test } from "vitest";
import { leadClock, minutesText } from "./leads";

const at = (iso: string) => new Date(iso);
const lead = (stage: "nurturing" | "needs_person" | "claimed") => ({
  stage,
  needs_person_at: "2026-12-17T15:00:00Z",
  call_by: "2026-12-17T15:15:00Z",
});

describe("lead clock", () => {
  test("a nurtured lead counts down to the 1-hour hand-off", () => {
    expect(leadClock(lead("nurturing"), at("2026-12-17T14:20:00Z"))?.text).toMatch(/in 40 min/);
  });
  test("a lead that needs a person counts down 15 minutes, then turns late", () => {
    expect(leadClock(lead("needs_person"), at("2026-12-17T15:05:00Z"))).toEqual({
      text: "Claim and call within 10 min.",
      late: false,
    });
    const late = leadClock(lead("needs_person"), at("2026-12-17T15:40:00Z"));
    expect(late?.late).toBe(true);
    expect(late?.text).toMatch(/25 min past/);
  });
  test("claimed leads have no clock", () => {
    expect(leadClock(lead("claimed"))).toBeNull();
  });
  test("minutes read plainly", () => {
    expect(minutesText(65)).toBe("1 hr 5 min");
    expect(minutesText(120)).toBe("2 hr");
  });
});
