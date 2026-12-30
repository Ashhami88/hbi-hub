import { describe, expect, it } from "vitest";
import { buildOwnerTickets, ownerTicketCounts, type OwnerReport } from "./owner-tickets";
import type { OwnerJob } from "./owner-data";

const job = (over: Partial<OwnerJob>): OwnerJob =>
  ({
    id: "j1",
    job_no: 1001,
    title: "No heat",
    status: "accepted",
    requested_at: "2026-12-20T10:00:00Z",
    property: { id: "p", name: "Sample Duplex (TEST)" },
    unit: { label: "Unit 1" },
    ...over,
  }) as OwnerJob;

const report: OwnerReport = {
  id: "r1",
  ticket_no: 7,
  issue: "leaking_sink",
  created_at: "2026-12-27T10:00:00Z",
  place: "Sample Duplex (TEST) · Unit 2",
};

describe("owner tickets", () => {
  it("turns jobs and tenant reports into one list with plain statuses", () => {
    const list = buildOwnerTickets([job({})], [report]);
    expect(list.map((t) => [t.ref, t.status])).toEqual([
      ["J-1001", "In progress"],
      ["#7", "Waiting"],
    ]);
    expect(list[0].href).toBe("/owner/request/j1");
    expect(list[1].href).toBeNull();
    expect(list[1].title).toBe("Leaking sink");
  });

  it("puts what needs the owner first and finished work last", () => {
    const list = buildOwnerTickets(
      [
        job({ id: "a", job_no: 1, status: "approved" }),
        job({ id: "b", job_no: 2, status: "awaiting_payment" }),
      ],
      [],
    );
    expect(list.map((t) => t.status)).toEqual(["Needs you", "Done"]);
  });

  it("counts open, needs you and done", () => {
    const list = buildOwnerTickets(
      [job({ id: "a", status: "approved" }), job({ id: "b", status: "in_review" })],
      [report],
    );
    expect(ownerTicketCounts(list)).toEqual({ open: 2, needsYou: 1, inProgress: 0, done: 1 });
  });
});

describe("ticket payment split", () => {
  it("shows pro price, fee and total only once a price exists", () => {
    const base = { id: "j", job_no: 1, title: "Leak", issue: "leak", tier: "urgent", route: "open_call", status: "open", owner_note: "", pro_amount_cents: 13000, fee_percent: 10, fee_cents: 1300, total_cents: 14300, auto_approved: false, requested_at: "2026-12-29T00:00:00Z" } as never;
    const [priced] = buildOwnerTickets([base], []);
    expect(priced.cost).toEqual({ proCents: 13000, feePercent: 10, feeCents: 1300, totalCents: 14300 });
    const [unpriced] = buildOwnerTickets([{ ...(base as object), total_cents: 0 } as never], []);
    expect(unpriced.cost).toBeUndefined();
  });
});
