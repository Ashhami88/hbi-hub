import { jobNo } from "@/config/refs";
import { attention, type Lane } from "@/lib/requests";
import type { OwnerJob } from "@/lib/owner-data";

/**
 * What an owner sees as a "ticket": their repair requests, plus problems a
 * tenant reported on their units that HBI is still looking at. Read only.
 * "Late" is not shown yet: the rule for when an owner request is late is not decided.
 */
export type OwnerReport = {
  id: string;
  ticket_no: number;
  issue: string;
  created_at: string;
  place: string;
};

export type OwnerTicketStatus = "Needs you" | "In progress" | "Waiting" | "Done";

export type OwnerTicket = {
  key: string;
  kind: "job" | "report";
  ref: string;
  title: string;
  place: string;
  status: OwnerTicketStatus;
  /** Where tapping it goes. Tenant reports have no page for owners yet. */
  href: string | null;
  at: string;
  /** The payment split, only for repair requests that already have a price. */
  cost?: { proCents: number; feePercent: number; feeCents: number; totalCents: number };
};

const laneStatus: Record<Lane, OwnerTicketStatus> = {
  you: "Needs you",
  live: "In progress",
  wait: "Waiting",
  done: "Done",
};

const words = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function buildOwnerTickets(jobs: OwnerJob[], reports: OwnerReport[]): OwnerTicket[] {
  const fromJobs: OwnerTicket[] = jobs.map((j) => ({
    key: `job-${j.id}`,
    kind: "job",
    ref: jobNo(j.job_no),
    title: j.title,
    place: [j.property?.name, j.unit?.label].filter(Boolean).join(" · "),
    status: laneStatus[attention(j).lane],
    href: `/owner/request/${j.id}`,
    at: j.requested_at,
    cost:
      j.total_cents > 0
        ? { proCents: j.pro_amount_cents, feePercent: Number(j.fee_percent), feeCents: j.fee_cents, totalCents: j.total_cents }
        : undefined,
  }));
  const fromReports: OwnerTicket[] = reports.map((r) => ({
    key: `report-${r.id}`,
    kind: "report",
    ref: `#${r.ticket_no}`,
    title: words(r.issue),
    place: r.place,
    status: "Waiting",
    href: null,
    at: r.created_at,
  }));
  // Open ones first (needs you, in progress, waiting), then done; newest first inside each group.
  const rank: Record<OwnerTicketStatus, number> = { "Needs you": 0, "In progress": 1, Waiting: 2, Done: 3 };
  return [...fromJobs, ...fromReports].sort(
    (a, b) => rank[a.status] - rank[b.status] || b.at.localeCompare(a.at),
  );
}

export const isOpenTicket = (t: OwnerTicket) => t.status !== "Done";

export function ownerTicketCounts(list: OwnerTicket[]) {
  return {
    open: list.filter(isOpenTicket).length,
    needsYou: list.filter((t) => t.status === "Needs you").length,
    inProgress: list.filter((t) => t.status === "In progress").length,
    done: list.filter((t) => t.status === "Done").length,
  };
}
