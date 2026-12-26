import type { JobStatus } from "@/config/repairs";

/**
 * Property Pulse: plain counts taken straight from the owner's repairs.
 * No scores, no predictions. If a count is zero it says zero.
 */
export type PulseJob = {
  status: JobStatus;
  reviewed_at: string | null;
  closed_at: string | null;
};

export type PulseCounts = {
  needsApproval: number;
  inProgress: number;
  inReview: number;
  onHold: number;
  completedThisMonth: number;
};

const TZ = "America/New_York";
const monthKey = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(d);

export function pulseCounts(jobs: PulseJob[], now: Date = new Date()): PulseCounts {
  const thisMonth = monthKey(now);
  const c: PulseCounts = { needsApproval: 0, inProgress: 0, inReview: 0, onHold: 0, completedThisMonth: 0 };
  for (const j of jobs) {
    if (j.status === "awaiting_payment") c.needsApproval++;
    else if (j.status === "open" || j.status === "accepted" || j.status === "checked_in") c.inProgress++;
    else if (j.status === "in_review") c.inReview++;
    else if (j.status === "disputed") c.onHold++;
    else if (j.status === "approved") {
      const done = j.reviewed_at ?? j.closed_at;
      if (done && monthKey(new Date(done)) === thisMonth) c.completedThisMonth++;
    }
  }
  return c;
}

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/** One short line per signal that has something to say, in order of importance. */
export function pulseLines(c: PulseCounts): string[] {
  const out: string[] = [];
  if (c.needsApproval) out.push(`${n(c.needsApproval, "repair needs", "repairs need")} your approval`);
  if (c.onHold) out.push(`${n(c.onHold, "repair is", "repairs are")} on hold with HBI`);
  if (c.inReview) out.push(`${n(c.inReview, "repair is", "repairs are")} in review`);
  if (c.inProgress) out.push(`${n(c.inProgress, "repair", "repairs")} in progress`);
  out.push(`${n(c.completedThisMonth, "repair", "repairs")} completed this month`);
  return out;
}
