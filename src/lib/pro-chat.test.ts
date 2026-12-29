import { describe, expect, it } from "vitest";
import { buildProProposal, runProTool, type ProChatData } from "./pro-chat";

const data: ProChatData = {
  offers: [{ job_id: "o1", job_no: 1001, title: "Kitchen leak", issue: "leak", tier: "urgent", pro_amount_cents: 15000, area: "Parkville" }],
  jobs: [{ id: "j1", job_no: 900, title: "Lock fix", status: "accepted", pro_amount_cents: 9000, closed_at: null }],
  tickets: [],
  earnings: { pending_cents: 9000, available_cents: 0, paid_cents: 50000, paid_week_cents: 12000 },
};

describe("pro chat", () => {
  it("offers show the area and pay, never an address", () => {
    const out = runProTool("list_offers", data);
    expect(out).toContain("Parkville");
    expect(out).toContain("$150");
    expect(out).not.toMatch(/address|lockbox/i);
  });

  it("reports earnings from the numbers it was given", () => {
    const e = JSON.parse(runProTool("get_earnings", data));
    expect(e.paid_this_week).toBe("$120");
    expect(e.pending).toBe("$90");
  });

  it("only proposes accepting an offer this pro actually has", () => {
    const ok = buildProProposal("propose_accept_offer", { job_number: "j-1001" }, data);
    expect(ok.ok && ok.proposal.jobId).toBe("o1");
    expect(buildProProposal("propose_accept_offer", { job_number: "J-5" }, data).ok).toBe(false);
    expect(buildProProposal("propose_accept_offer", { job_number: "J-900" }, data).ok).toBe(false);
  });
});
