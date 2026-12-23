import type { JobStatus, TimingTier } from "@/config/repairs";

/**
 * Tenant-side wording and small rules (spec 3.4). Plain words, no prices:
 * tenants never see what a repair costs.
 */

export type TenantReportStatus = "with_hbi" | "sent_to_owner" | "closed";
export type Tone = "blue" | "green" | "amber" | "neutral";

/** What the tenant sees for a job's step. */
export const tenantJobStatus: Record<JobStatus, { label: string; tone: Tone }> =
  {
    quoting: { label: "Owner is getting quotes", tone: "blue" },
    awaiting_payment: { label: "Waiting on owner", tone: "blue" },
    open: { label: "Finding a pro", tone: "blue" },
    accepted: { label: "Pro scheduled", tone: "blue" },
    checked_in: { label: "Pro on site", tone: "green" },
    in_review: { label: "Work done", tone: "green" },
    disputed: { label: "HBI is checking the work", tone: "amber" },
    approved: { label: "Done", tone: "green" },
    refunded: { label: "Closed", tone: "neutral" },
    cancelled: { label: "Cancelled", tone: "neutral" },
  };

export const reportStatus: Record<
  TenantReportStatus,
  { label: string; tone: Tone }
> = {
  with_hbi: { label: "With HBI", tone: "blue" },
  sent_to_owner: { label: "Waiting on owner", tone: "blue" },
  closed: { label: "Closed by HBI", tone: "neutral" },
};

/** Job steps that still count as an open repair. */
export const openJobStatuses: JobStatus[] = [
  "quoting",
  "awaiting_payment",
  "open",
  "accepted",
  "checked_in",
  "disputed",
];
/** A "This problem came back" link only makes sense once the work is finished. */
export const finishedJobStatuses: JobStatus[] = ["in_review", "approved"];

/** When the pro is due, in tenant words. */
export const arriveBy: Record<TimingTier, string> = {
  urgent: "Today",
  premium: "Next day",
  standard: "Within 3 to 5 days",
};

/** Ticket numbers read like "#1042". */
export const ticket = (n: number | null | undefined) => (n ? `#${n}` : "");

/** The next rent due date for a due day (1 to 28), e.g. "Jan 1". Baltimore time. */
export function nextDueDate(dueDay: number, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  })
    .formatToParts(now)
    .reduce<Record<string, number>>(
      (o, p) =>
        p.type === "literal" ? o : { ...o, [p.type]: Number(p.value) },
      {},
    );
  let year = parts.year;
  let month = parts.month; // 1-12
  if (parts.day > dueDay) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return new Date(Date.UTC(year, month - 1, dueDay, 12)).toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", timeZone: "UTC" },
  );
}

/** Get-ready tips by issue, shown when a pro is coming (prototype). */
export const getReadyTip: Record<string, string> = {
  leak: "Get ready: clear under the sink and secure pets.",
  no_heat: "Get ready: clear the way to the furnace or heater and secure pets.",
  lock: "Get ready: be ready to let the pro in, or check the entry note with HBI.",
  appliance: "Get ready: clear space around the appliance and secure pets.",
  electrical: "Get ready: clear the way to the breaker panel and secure pets.",
  other: "Get ready: clear the area and secure pets.",
};

/** Jobs whose work finished in the last 3 days: the Home card shows their photos. */
export function recentlyFinished<
  T extends { status: JobStatus; closed_at: string | null },
>(jobs: T[], now: Date = new Date()): T[] {
  const cutoff = now.getTime() - 3 * 86_400_000;
  return jobs.filter(
    (j) =>
      finishedJobStatuses.includes(j.status) &&
      !!j.closed_at &&
      new Date(j.closed_at).getTime() > cutoff,
  );
}

/** Where a repair stands, in tenant words: the job's step if it became a job, else the report's. */
export function repairStatus(r: {
  job: { status: JobStatus } | null;
  report: { status: TenantReportStatus } | null;
}) {
  if (r.job) return tenantJobStatus[r.job.status];
  return reportStatus[r.report?.status ?? "with_hbi"];
}

/** "Dec 13" in Baltimore time. */
export const shortDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "America/New_York",
      })
    : "";

/** Labels for each kind of update from HBI. */
export const updateTag = {
  announcement: "ANNOUNCEMENT",
  notice: "NOTICE",
  form: "FORM",
} as const;

/** Left menu of the tenant web portal on wide screens (spec 3.8 item 4). Phones keep the three bottom tabs. */
export const tenantPortalMenu = [
  { id: "home", label: "Home", href: "/tenant" },
  { id: "repairs", label: "Repairs", href: "/tenant/repairs" },
  { id: "payments", label: "Payments", href: "/tenant/payments" },
  { id: "updates", label: "Updates", href: "/tenant/updates" },
  { id: "documents", label: "Documents", href: "/tenant/documents" },
];
