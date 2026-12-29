import { jobNo } from "@/config/refs";
import type { JobStatus } from "@/config/repairs";

/**
 * What a pro sees as a "ticket": their own jobs, plus problems an owner
 * reported on their work. Read only.
 */
export type ProTicketJob = { id: string; job_no: number; title: string; status: JobStatus; accepted_at?: string | null; closed_at: string | null };
export type ProProblem = { id: string; job_id: string; reason: string; created_at: string; case_status: string };

export type ProTicketStatus = "Needs you" | "In progress" | "Waiting" | "Done";

export type ProTicket = {
  key: string;
  ref: string;
  title: string;
  detail: string;
  status: ProTicketStatus;
  href: string;
  at: string;
};

const jobStatus: Partial<Record<JobStatus, ProTicketStatus>> = {
  accepted: "In progress",
  checked_in: "In progress",
  in_review: "Waiting",
  disputed: "Needs you",
  approved: "Done",
};

const detailFor: Partial<Record<JobStatus, string>> = {
  accepted: "Accepted. Check in when you arrive.",
  checked_in: "On site",
  in_review: "Waiting for the owner's review",
  disputed: "On hold. Fix the problem and tell HBI.",
  approved: "Approved and paid",
};

export function buildProTickets(jobs: ProTicketJob[], problems: ProProblem[]): ProTicket[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const fromJobs: ProTicket[] = jobs
    .filter((j) => jobStatus[j.status])
    .map((j) => ({
      key: `job-${j.id}`,
      ref: jobNo(j.job_no),
      title: j.title,
      detail: detailFor[j.status] ?? "",
      status: jobStatus[j.status]!,
      href: `/pro/job/${j.id}`,
      at: j.closed_at ?? j.accepted_at ?? "",
    }));
  const fromProblems: ProTicket[] = problems
    .filter((p) => p.case_status !== "resolved" && byId.has(p.job_id))
    .map((p) => {
      const j = byId.get(p.job_id)!;
      return {
        key: `problem-${p.id}`,
        ref: `Case ${jobNo(j.job_no)}`,
        title: p.reason,
        detail: `Reported on ${j.title}. HBI is looking at it.`,
        status: "Waiting" as const,
        href: `/pro/job/${j.id}`,
        at: p.created_at,
      };
    });
  const rank: Record<ProTicketStatus, number> = { "Needs you": 0, "In progress": 1, Waiting: 2, Done: 3 };
  return [...fromJobs, ...fromProblems].sort((a, b) => rank[a.status] - rank[b.status] || b.at.localeCompare(a.at));
}

export function proTicketCounts(list: ProTicket[]) {
  return {
    open: list.filter((t) => t.status !== "Done").length,
    needsYou: list.filter((t) => t.status === "Needs you").length,
    inProgress: list.filter((t) => t.status === "In progress").length,
    done: list.filter((t) => t.status === "Done").length,
  };
}
