import { describe, expect, test } from "vitest";
import { feeCents, formatCents, timeLeft } from "@/lib/money";
import {
  cancelRule,
  earnedThisWeek,
  teamKind,
  recentlyPaid,
  startOfWeek,
  trackerSteps,
  type TrackerJob,
} from "@/config/repairs";

describe("money", () => {
  test("formats whole dollars without cents and others with cents", () => {
    expect(formatCents(9500)).toBe("$95");
    expect(formatCents(9350)).toBe("$93.50");
    expect(formatCents(220000)).toBe("$2,200");
  });

  test("the 10% test fee matches the database's rounding", () => {
    expect(feeCents(20000, 10)).toBe(2000);
    expect(feeCents(8500, 10)).toBe(850);
    expect(feeCents(1005, 10)).toBe(101);
  });

  test("time left reads in hours, then minutes", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(timeLeft(new Date("2026-12-18T11:30:00Z"), now)).toBe("47 hr left");
    expect(timeLeft(new Date("2026-12-16T12:35:00Z"), now)).toBe("35 min left");
    expect(timeLeft(new Date("2026-12-16T11:00:00Z"), now)).toBe("Time's up");
  });
});

describe("tracker", () => {
  const base: TrackerJob = {
    status: "open",
    requested_at: "2026-12-16T12:00:00Z",
    paid_at: "2026-12-16T12:01:00Z",
    accepted_at: null,
    checked_in_at: null,
    closed_at: null,
    reviewed_at: null,
    cancelled_at: null,
  };

  test("a new paid job has only the first step done", () => {
    expect(trackerSteps(base).map((s) => s.done)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  test("a job in review has four steps done", () => {
    const job = {
      ...base,
      status: "in_review" as const,
      accepted_at: "x",
      checked_in_at: "x",
      closed_at: "2026-12-16T15:00:00Z",
    };
    expect(trackerSteps(job).map((s) => s.done)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  test("cancel is free before a pro accepts, then costs the trip fee", () => {
    expect(cancelRule("awaiting_payment")).toBe("free");
    expect(cancelRule("open")).toBe("free");
    expect(cancelRule("accepted")).toBe("trip_fee");
    expect(cancelRule("in_review")).toBe("none");
  });
});

test("a job paid in the last hour keeps its Paid note; older ones don't", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const jobs = [
    { id: "a", status: "open" as const, paid_at: "2026-12-16T11:30:00Z" },
    { id: "b", status: "open" as const, paid_at: "2026-12-16T10:00:00Z" },
    { id: "c", status: "accepted" as const, paid_at: "2026-12-16T11:50:00Z" },
  ];
  expect(recentlyPaid(jobs, now).map((j) => j.id)).toEqual(["a"]);
});

test("the pro's week starts Monday at midnight, Baltimore time", () => {
  // Wednesday Dec 16, 2026, 10 PM in Baltimore is Thursday 03:00 UTC.
  expect(startOfWeek(new Date("2026-12-17T03:00:00Z")).toISOString()).toBe(
    "2026-12-14T05:00:00.000Z",
  );
});

test("this week's earnings leave out last week and refunded jobs", () => {
  const now = new Date("2026-12-17T03:00:00Z");
  const jobs = [
    {
      status: "approved" as const,
      closed_at: "2026-12-15T15:00:00Z",
      pro_amount_cents: 8500,
    },
    {
      status: "in_review" as const,
      closed_at: "2026-12-16T15:00:00Z",
      pro_amount_cents: 12000,
    },
    {
      status: "refunded" as const,
      closed_at: "2026-12-16T15:00:00Z",
      pro_amount_cents: 5000,
    },
    {
      status: "approved" as const,
      closed_at: "2026-12-12T15:00:00Z",
      pro_amount_cents: 9900,
    },
    { status: "accepted" as const, closed_at: null, pro_amount_cents: 7000 },
  ];
  expect(earnedThisWeek(jobs, now)).toBe(20500);
});

test("Control center tiles: disputes, late, waiting on owner, in review", () => {
  const now = new Date("2026-12-16T22:00:00Z");
  const paid = (hoursAgo: number) =>
    new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
  expect(
    teamKind({ status: "disputed", tier: "standard", paid_at: paid(1) }, now),
  ).toBe("dispute");
  expect(
    teamKind(
      { status: "awaiting_payment", tier: "standard", paid_at: null },
      now,
    ),
  ).toBe("wait");
  expect(
    teamKind({ status: "in_review", tier: "urgent", paid_at: paid(30) }, now),
  ).toBe("review");
  // Temporary late rule: urgent after 12 hr with no check-in; standard after 5 days.
  expect(
    teamKind({ status: "accepted", tier: "urgent", paid_at: paid(13) }, now),
  ).toBe("late");
  expect(
    teamKind({ status: "open", tier: "urgent", paid_at: paid(11) }, now),
  ).toBeNull();
  expect(
    teamKind({ status: "open", tier: "standard", paid_at: paid(100) }, now),
  ).toBeNull();
  expect(
    teamKind({ status: "checked_in", tier: "urgent", paid_at: paid(20) }, now),
  ).toBeNull();
});
