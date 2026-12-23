import { describe, expect, test } from "vitest";
import {
  checklistSteps,
  needsHelp,
  ordinal,
  statusOf,
  type ResidentRow,
} from "./residents";

const base: ResidentRow = {
  id: "r",
  full_name: "Test",
  email: "t@example.com",
  monthly_rent_cents: 100000,
  due_day: 1,
  created_at: "2026-12-01T12:00:00Z",
  signed_up_at: null,
  details_confirmed_at: null,
  notices_set_at: null,
  emergency_seen_at: null,
  setup_done_at: null,
  building: "B",
  unit: "U",
};
const now = new Date("2026-12-10T12:00:00Z");

describe("residents tab rules", () => {
  test("status follows the invite, sign-up and checklist", () => {
    expect(statusOf(base)).toBe("invited");
    expect(statusOf({ ...base, signed_up_at: "2026-12-02T00:00:00Z" })).toBe(
      "signed_up",
    );
    expect(
      statusOf({
        ...base,
        signed_up_at: "2026-12-02T00:00:00Z",
        setup_done_at: "2026-12-03T00:00:00Z",
      }),
    ).toBe("setup_done");
  });

  test("needs help after 3 days stuck, never once setup is done", () => {
    expect(
      needsHelp({ ...base, created_at: "2026-12-08T12:00:00Z" }, now),
    ).toBe(false);
    expect(needsHelp(base, now)).toBe(true);
    expect(
      needsHelp({ ...base, signed_up_at: "2026-12-09T12:00:00Z" }, now),
    ).toBe(false);
    expect(
      needsHelp({ ...base, signed_up_at: "2026-12-05T12:00:00Z" }, now),
    ).toBe(true);
    expect(
      needsHelp(
        {
          ...base,
          signed_up_at: "2026-12-02T00:00:00Z",
          setup_done_at: "2026-12-02T01:00:00Z",
        },
        now,
      ),
    ).toBe(false);
  });

  test("checklist steps and day endings", () => {
    expect(
      checklistSteps({ ...base, notices_set_at: "x" }).map((s) => s.done),
    ).toEqual([false, true, false]);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map((n) => n + ordinal(n))).toEqual(
      ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"],
    );
  });
});
