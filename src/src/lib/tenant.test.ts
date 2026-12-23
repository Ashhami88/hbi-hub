import { describe, expect, test } from "vitest";
import { nextDueDate, recentlyFinished, repairStatus } from "@/config/tenant";

describe("nextDueDate (Baltimore time)", () => {
  test("later this month when the due day is still ahead", () => {
    expect(nextDueDate(20, new Date("2026-12-17T15:00:00Z"))).toBe("Dec 20");
  });
  test("next month once the due day has passed, across the new year", () => {
    expect(nextDueDate(1, new Date("2026-12-17T15:00:00Z"))).toBe("Jan 1");
  });
  test("today counts as due today", () => {
    expect(nextDueDate(17, new Date("2026-12-17T15:00:00Z"))).toBe("Dec 17");
  });
  test("uses Baltimore's date, not the computer's (late evening on the 1st)", () => {
    // 11:30 PM Dec 1 in Baltimore is already Dec 2 in UTC.
    expect(nextDueDate(1, new Date("2026-12-02T04:30:00Z"))).toBe("Dec 1");
  });
});

describe("repairStatus", () => {
  test("a report still with HBI", () => {
    expect(
      repairStatus({ job: null, report: { status: "with_hbi" } }).label,
    ).toBe("With HBI");
  });
  test("once it is a job, the job's step wins", () => {
    expect(
      repairStatus({
        job: { status: "awaiting_payment" },
        report: { status: "sent_to_owner" },
      }).label,
    ).toBe("Waiting on owner");
    expect(
      repairStatus({ job: { status: "checked_in" }, report: null }).label,
    ).toBe("Pro on site");
  });
});

describe("recentlyFinished", () => {
  const now = new Date("2026-12-17T15:00:00Z");
  test("only finished work from the last 3 days", () => {
    const jobs = [
      {
        id: "a",
        status: "approved" as const,
        closed_at: "2026-12-16T15:00:00Z",
      },
      {
        id: "b",
        status: "approved" as const,
        closed_at: "2026-12-10T15:00:00Z",
      },
      { id: "c", status: "accepted" as const, closed_at: null },
      {
        id: "d",
        status: "in_review" as const,
        closed_at: "2026-12-17T10:00:00Z",
      },
    ];
    expect(recentlyFinished(jobs, now).map((j) => j.id)).toEqual(["a", "d"]);
  });
});

describe("web portal menu", () => {
  test("has the five spec items, all inside the tenant side (so sign-in protects them)", async () => {
    const { tenantPortalMenu } = await import("@/config/tenant");
    expect(tenantPortalMenu.map((m) => m.label)).toEqual([
      "Home",
      "Repairs",
      "Payments",
      "Updates",
      "Documents",
    ]);
    for (const m of tenantPortalMenu)
      expect(m.href === "/tenant" || m.href.startsWith("/tenant/")).toBe(true);
  });
});
