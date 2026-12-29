import { describe, expect, it } from "vitest";
import { buildProTickets, proTicketCounts, type ProTicketJob } from "./pro-tickets";

const job = (o: Partial<ProTicketJob>): ProTicketJob => ({ id: "j1", job_no: 1001, title: "No heat", status: "accepted", accepted_at: "2026-12-20T10:00:00Z", closed_at: null, ...o });

describe("pro tickets", () => {
  it("shows the pro's jobs with plain statuses and skips jobs they never accepted", () => {
    const list = buildProTickets([job({}), job({ id: "j2", job_no: 2, status: "open" }), job({ id: "j3", job_no: 3, status: "in_review" })], []);
    expect(list.map((t) => [t.ref, t.status])).toEqual([["J-1001", "In progress"], ["J-3", "Waiting"]]);
  });

  it("puts held jobs first, finished last, and counts open ones", () => {
    const list = buildProTickets([job({ id: "a", job_no: 1, status: "approved" }), job({ id: "b", job_no: 2, status: "disputed" })], []);
    expect(list.map((t) => t.status)).toEqual(["Needs you", "Done"]);
    expect(proTicketCounts(list)).toEqual({ open: 1, needsYou: 1, inProgress: 0, done: 1 });
  });

  it("adds open owner-reported problems on their own jobs, not resolved ones or other pros' jobs", () => {
    const list = buildProTickets(
      [job({})],
      [
        { id: "p1", job_id: "j1", reason: "Not fixed", created_at: "2026-12-27T10:00:00Z", case_status: "open" },
        { id: "p2", job_id: "j1", reason: "Old", created_at: "2026-12-01T10:00:00Z", case_status: "resolved" },
        { id: "p3", job_id: "other", reason: "Not theirs", created_at: "2026-12-27T10:00:00Z", case_status: "open" },
      ],
    );
    expect(list.filter((t) => t.ref.startsWith("Case")).map((t) => t.title)).toEqual(["Not fixed"]);
  });
});
