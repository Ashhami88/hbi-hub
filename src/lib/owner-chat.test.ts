import { describe, expect, it } from "vitest";
import { runTool, type ChatData } from "./owner-chat";

const data: ChatData = {
  properties: [{ id: "p1", name: "Sample Duplex (TEST)", area: "Baltimore", address: null, photo_url: null, units: [{ id: "u1", label: "Unit 1" }, { id: "u2", label: "Unit 2" }] }],
  jobs: [
    { id: "j1", job_no: 1001, title: "No heat", status: "accepted", total_cents: 13200, requested_at: "2026-12-20T10:00:00Z", paid_at: null, property: { id: "p1", name: "Sample Duplex (TEST)" }, unit: { label: "Unit 1" } } as never,
  ],
  tickets: [],
  residents: [{ unit_id: "u1", full_name: "Secret Name", monthly_rent_cents: 150000, lease_end: null, moved_out_at: null }],
};

describe("owner chat tools", () => {
  it("shows properties with occupancy and rent from real records", () => {
    const out = JSON.parse(runTool("list_properties", data));
    expect(out[0]).toMatchObject({ name: "Sample Duplex (TEST)", units: 2, occupied_units: 1, monthly_rent: "$1,500" });
  });

  it("never hands tenant names to the model", () => {
    for (const t of ["list_properties", "list_requests", "list_tickets", "list_lease_ends"]) {
      expect(runTool(t, data)).not.toContain("Secret Name");
    }
  });

  it("lists requests with plain statuses", () => {
    const out = JSON.parse(runTool("list_requests", data));
    expect(out[0]).toMatchObject({ number: "J-1001", status: "Pro accepted", total: "$132" });
  });

  it("returns an error for an unknown tool", () => {
    expect(runTool("delete_everything", data)).toContain("unknown tool");
  });
});

import { buildProposal } from "./owner-chat";

describe("owner chat proposals", () => {
  it("builds a repair proposal from the owner's own property, never choosing a price", () => {
    const out = buildProposal("propose_repair", { property: "sample duplex (test)", unit: "unit 2", issue: "leak", tier: "urgent", note: "Under the sink" }, data);
    expect(out.ok).toBe(true);
    if (out.ok && out.proposal.kind === "repair") {
      expect(out.proposal).toMatchObject({ propertyId: "p1", unitId: "u2", issue: "leak", tier: "urgent" });
      expect(out.proposal.summary).toContain("HBI sets the price");
    }
  });

  it("asks which unit when a property has several", () => {
    const out = buildProposal("propose_repair", { property: "Sample Duplex (TEST)", issue: "leak", tier: "standard" }, data);
    expect(out).toMatchObject({ ok: false });
  });

  it("rejects a property that is not theirs, a bad issue, and premium", () => {
    expect(buildProposal("propose_repair", { property: "Someone Else", issue: "leak", tier: "urgent" }, data).ok).toBe(false);
    expect(buildProposal("propose_repair", { property: "Sample Duplex (TEST)", unit: "Unit 1", issue: "roof", tier: "urgent" }, data).ok).toBe(false);
    expect(buildProposal("propose_repair", { property: "Sample Duplex (TEST)", unit: "Unit 1", issue: "leak", tier: "premium" }, data).ok).toBe(false);
  });

  it("builds a question proposal only for their own request numbers", () => {
    expect(buildProposal("propose_job_question", { job_number: "j-1001", question: "Was the filter replaced?" }, data).ok).toBe(true);
    expect(buildProposal("propose_job_question", { job_number: "J-9999", question: "Hi" }, data).ok).toBe(false);
  });
});
