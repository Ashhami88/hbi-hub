import { describe, expect, it } from "vitest";
import { ago, submitted, buildRows, chipFor, tabCounts, type TableJob } from "./jobs-table";

const now = new Date("2026-12-29T15:00:00Z");
const job = (o: Partial<TableJob>): TableJob => ({
  id: "j", job_no: 1001, issue: "leak", tier: "standard", status: "open", paid_at: null, total_cents: 15950,
  requested_at: "2026-12-29T13:00:00Z", updated_at: "2026-12-29T14:00:00Z", property: { name: "Sample Duplex" }, unit: { label: "Unit 1" }, pro_id: null, ...o,
});

describe("jobs table", () => {
  it("sorts each job into one plain status", () => {
    expect(chipFor(job({ status: "awaiting_payment" }), now).chip).toBe("New");
    expect(chipFor(job({ status: "accepted", paid_at: "2026-12-29T14:00:00Z" }), now).chip).toBe("Assigned");
    expect(chipFor(job({ status: "checked_in" }), now).chip).toBe("In Progress");
    expect(chipFor(job({ status: "in_review" }), now).chip).toBe("HBI Review");
    expect(chipFor(job({ status: "approved" }), now).chip).toBe("Completed");
    expect(chipFor(job({ status: "cancelled" }), now).tab).toBeNull();
  });

  it("marks a paid, untaken urgent job as Late after the late limit", () => {
    const late = chipFor(job({ status: "open", tier: "urgent", paid_at: "2026-12-20T00:00:00Z" }), now);
    expect(late).toEqual({ chip: "Late", tab: "late" });
  });

  it("builds rows newest first with pro names, and counts tabs", () => {
    const rows = buildRows(
      [job({ id: "a", updated_at: "2026-12-29T10:00:00Z", status: "checked_in", pro_id: "p1" }), job({ id: "b", job_no: 1002 })],
      { p1: "Pat Pro" },
      new Set(["b"]),
      now,
    );
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(rows[1].pro).toBe("Pat Pro");
    expect(rows[0].amount).toBe("$159.50");
    const c = tabCounts(rows);
    expect([c.all, c.new, c.progress, c.action]).toEqual([2, 1, 1, 1]);
  });

  it("says days, not hundreds of hours", () => {
    expect(ago("2026-12-29T14:55:00Z", now)).toBe("5m ago");
    expect(ago("2026-12-29T09:00:00Z", now)).toBe("6h ago");
    expect(ago("2026-12-18T15:00:00Z", now)).toBe("11d ago");
  });
});

import { buildActivity, buildProStatus } from "./jobs-table";
describe("jobs dashboard side panels", () => {
  it("activity comes from real timestamps, newest first, and skips missing ones", () => {
    const items = buildActivity(
      [{ id: "a", job_no: 5, requested_at: "2026-12-29T08:00:00Z", paid_at: "2026-12-29T09:00:00Z", accepted_at: "2026-12-29T10:00:00Z", checked_in_at: null, closed_at: null, cancelled_at: null, pro_id: "p1" }],
      { p1: "Pat Pro" },
    );
    expect(items.map((i) => i.text)).toEqual(["J-5 accepted by Pat Pro", "J-5 approved and paid by the owner", "J-5 requested"]);
  });
  it("pro status only says what jobs show", () => {
    const s = buildProStatus([{ pro_id: "p1", status: "accepted" }, { pro_id: "p2", status: "approved" }, { pro_id: null, status: "open" }], { p1: "Pat", p2: "Zed" });
    expect(s).toEqual([{ id: "p1", name: "Pat", label: "On job (1)", busy: true }, { id: "p2", name: "Zed", label: "No open jobs", busy: false }]);
  });
});

describe("submission date", () => {
  it("shows the date and time in Baltimore time", () => {
    expect(submitted("2026-12-30T20:24:00Z")).toEqual({ date: "Dec 30", time: "3:24 PM" });
  });
});
