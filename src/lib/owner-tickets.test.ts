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
