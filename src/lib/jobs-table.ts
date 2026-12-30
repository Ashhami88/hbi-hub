import { jobNo } from "@/config/refs";
import { isLate, issueLabel, type JobStatus, type RepairIssue, type TimingTier } from "@/config/repairs";
import { formatCents } from "@/lib/money";

/** One row of the Control center Jobs table. Built from real jobs; nothing here is invented. */
export type JobTab = "new" | "assigned" | "progress" | "review" | "done" | "late";
export type JobStatusChip = "New" | "Assigned" | "In Progress" | "HBI Review" | "On hold" | "Completed" | "Late" | "Cancelled" | "Refunded";

export type TableJob = {
  id: string;
  job_no: number;
  issue: RepairIssue;
  tier: TimingTier;
  status: JobStatus;
  paid_at: string | null;
  total_cents: number;
  requested_at: string;
  updated_at: string;
  property: { name: string } | null;
  unit: { label: string } | null;
  pro_id: string | null;
};

export type JobRow = {
  id: string;
  ref: string;
  issue: string;
  issueId: RepairIssue;
  property: string;
  place: string;
  pro: string;
  priority: "Urgent" | "Standard" | "Premium";
  chip: JobStatusChip;
  tab: JobTab | null;
  amount: string;
  submittedAt: string;
  updatedAt: string;
  needsAction: boolean;
  search: string;
};

export function chipFor(j: Pick<TableJob, "status" | "tier" | "paid_at">, now: Date): { chip: JobStatusChip; tab: JobTab | null } {
  if (isLate(j, now)) return { chip: "Late", tab: "late" };
  switch (j.status) {
    case "quoting":
    case "awaiting_payment":
    case "open":
      return { chip: "New", tab: "new" };
    case "accepted":
      return { chip: "Assigned", tab: "assigned" };
    case "checked_in":
      return { chip: "In Progress", tab: "progress" };
    case "in_review":
      return { chip: "HBI Review", tab: "review" };
    case "disputed":
      return { chip: "On hold", tab: "review" };
    case "approved":
      return { chip: "Completed", tab: "done" };
    case "refunded":
      return { chip: "Refunded", tab: null };
    default:
      return { chip: "Cancelled", tab: null };
  }
}

export function buildRows(
  jobs: TableJob[],
  proNames: Record<string, string>,
  actionIds: ReadonlySet<string>,
  now: Date = new Date(),
): JobRow[] {
  return [...jobs]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((j) => {
      const { chip, tab } = chipFor(j, now);
      const issue = issueLabel(j.issue);
      const place = [j.property?.name, j.unit?.label].filter(Boolean).join(" · ");
      const pro = j.pro_id ? (proNames[j.pro_id] ?? "Pro") : "—";
      const ref = jobNo(j.job_no);
      return {
        id: j.id,
        ref,
        issue,
        issueId: j.issue,
        property: j.property?.name ?? "",
        place,
        pro,
        priority: j.tier === "urgent" ? "Urgent" : j.tier === "premium" ? "Premium" : "Standard",
        chip,
        tab,
        amount: formatCents(j.total_cents),
        submittedAt: j.requested_at,
        updatedAt: j.updated_at,
        needsAction: actionIds.has(j.id),
        search: `${ref} ${issue} ${place} ${pro}`.toLowerCase(),
      };
    });
}

export function tabCounts(rows: JobRow[]) {
  const n = (t: JobTab) => rows.filter((r) => r.tab === t).length;
  return {
    all: rows.length,
    new: n("new"),
    assigned: n("assigned"),
    progress: n("progress"),
    review: n("review"),
    done: n("done"),
    late: n("late"),
    action: rows.filter((r) => r.needsAction).length,
  };
}

/** When a job was submitted, in Baltimore time: a short date plus the time, e.g. Dec 30 and 3:24 PM. */
export function submitted(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const tz = "America/New_York";
  return {
    date: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz }),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }),
  };
}

/** "5m ago", "3h ago", "11d ago". Days, not hundreds of hours. */
export function ago(iso: string, now: Date = new Date()): string {
  const mins = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 48 * 60) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

export type ActivityJob = {
  id: string;
  job_no: number;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  cancelled_at: string | null;
  pro_id: string | null;
};
export type ActivityItem = { key: string; text: string; at: string; tone: "good" | "gold" | "blue" | "grey" };

/** Recent happenings, read straight from each job's own timestamps. Nothing is stored or made up. */
export function buildActivity(jobs: ActivityJob[], proNames: Record<string, string>, limit = 6): ActivityItem[] {
  const out: ActivityItem[] = [];
  for (const j of jobs) {
    const ref = jobNo(j.job_no);
    const pro = j.pro_id ? (proNames[j.pro_id] ?? "a pro") : "a pro";
    const add = (kind: string, at: string | null, text: string, tone: ActivityItem["tone"]) => {
      if (at) out.push({ key: `${j.id}-${kind}`, text, at, tone });
    };
    add("req", j.requested_at, `${ref} requested`, "grey");
    add("paid", j.paid_at, `${ref} approved and paid by the owner`, "gold");
    add("acc", j.accepted_at, `${ref} accepted by ${pro}`, "good");
    add("in", j.checked_in_at, `${ref}: ${pro} checked in`, "blue");
    add("done", j.closed_at, `${ref} closed out for review`, "good");
    add("x", j.cancelled_at, `${ref} cancelled`, "grey");
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export type ProStatusRow = { id: string; name: string; label: string; busy: boolean };

/** Pros who have jobs, with how many are open right now. We don't track availability, so we only say what the jobs show. */
export function buildProStatus(jobs: { pro_id: string | null; status: JobStatus }[], proNames: Record<string, string>): ProStatusRow[] {
  const map = new Map<string, number>();
  for (const j of jobs) {
    if (!j.pro_id) continue;
    const open = j.status === "accepted" || j.status === "checked_in";
    map.set(j.pro_id, (map.get(j.pro_id) ?? 0) + (open ? 1 : 0));
  }
  return [...map.entries()]
    .map(([id, n]) => ({ id, name: proNames[id] ?? "Pro", label: n > 0 ? `On job (${n})` : "No open jobs", busy: n > 0 }))
    .sort((a, b) => Number(b.busy) - Number(a.busy) || a.name.localeCompare(b.name))
    .slice(0, 6);
}
