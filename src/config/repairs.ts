/**
 * Words for the repair loop, from the spec (3.3) and the owner prototype.
 * Kept in one place so screens and tests agree.
 */
export type RepairIssue =
  "leak" | "no_heat" | "lock" | "appliance" | "electrical" | "other";
export type TimingTier = "urgent" | "standard" | "premium";
export type JobRoute = "open_call" | "name_price" | "take_bids";
export type JobStatus =
  | "quoting"
  | "awaiting_payment"
  | "open"
  | "accepted"
  | "checked_in"
  | "in_review"
  | "disputed"
  | "approved"
  | "refunded"
  | "cancelled";

export const issues: { id: RepairIssue; label: string }[] = [
  { id: "leak", label: "Leak" },
  { id: "no_heat", label: "No heat" },
  { id: "lock", label: "Lock" },
  { id: "appliance", label: "Appliance" },
  { id: "electrical", label: "Electrical" },
  { id: "other", label: "Other" },
];

export const tiers: {
  id: TimingTier;
  label: string;
  note: string;
  premiumOnly?: boolean;
}[] = [
  {
    id: "urgent",
    label: "Urgent",
    note: "Same day. Every plan. Leaks, no heat, broken locks.",
  },
  {
    id: "standard",
    label: "Standard",
    note: "Done in 3 to 5 days. Included in your plan.",
  },
  {
    id: "premium",
    label: "Premium · next day",
    note: "Next-day service on everything. Premium plan.",
    premiumOnly: true,
  },
];

/** Pick a pro and Take bids come later with the Job board and HBI Network. */
export const routes: { id: JobRoute; label: string }[] = [
  { id: "open_call", label: "Open call" },
  { id: "name_price", label: "Name the price" },
  { id: "take_bids", label: "Take bids" },
];

export const problemReasons = [
  "Not finished",
  "Not fixed",
  "New damage",
] as const;

/** Name the price: $10 steps, never under $40 (prototype). */
export const namedPrice = { start: 12000, step: 1000, min: 4000 };

/** Auto-approve limit: $25 steps (spec 3.3), $0 to $1,000. */
export const autoApprove = { step: 2500, min: 0, max: 100000 };

export const issueLabel = (id: string) =>
  issues.find((i) => i.id === id)?.label ?? id;
export const tierLabel = (id: string) =>
  tiers.find((t) => t.id === id)?.label ?? id;
export const routeLabel = (id: string) =>
  routes.find((r) => r.id === id)?.label ?? id;

export const statusLabel: Record<JobStatus, string> = {
  quoting: "Getting quotes",
  awaiting_payment: "Needs your OK",
  open: "Finding a pro",
  accepted: "Pro accepted",
  checked_in: "Pro on site",
  in_review: "Ready for review",
  disputed: "On hold",
  approved: "Done",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

export type TrackerJob = {
  status: JobStatus;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  reviewed_at: string | null;
  cancelled_at: string | null;
};

export type TrackStep = { label: string; note: string; done: boolean };

/** "Dec 16, 10:16 PM" in Baltimore time, whatever computer the app runs on. */
export const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/New_York",
      })
    : "";

/** "10:16 PM" in Baltimore time. */
export const clock = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/New_York",
      })
    : "";

/** What each timing tier means for the pro (prototype: Urgent = same day, Standard = 3 to 5 days, Premium = next day). */
export const tierDeadline: Record<TimingTier, string> = {
  urgent: "Today · same day",
  premium: "Next day",
  standard: "Within 3 to 5 days",
};

/** The five tracker steps from the prototype, filled from the job's times. */
export function trackerSteps(job: TrackerJob): TrackStep[] {
  return [
    { label: "Request sent", note: when(job.requested_at), done: true },
    {
      label: "Pro accepted",
      note: job.accepted_at
        ? when(job.accepted_at)
        : "You see who and their portfolio",
      done: !!job.accepted_at,
    },
    {
      label: "Pro checked in",
      note: job.checked_in_at
        ? when(job.checked_in_at)
        : "Your tenant tracks the ETA in their app",
      done: !!job.checked_in_at,
    },
    {
      label: "Before and after photos",
      note: job.closed_at ? `Sent ${when(job.closed_at)}` : "Sent to your app",
      done: !!job.closed_at,
    },
    {
      label: "Job closed",
      note: job.reviewed_at
        ? when(job.reviewed_at)
        : "Cost shows on your statement",
      done: job.status === "approved" || job.status === "refunded",
    },
  ];
}

/** Can the owner still cancel, and does the trip fee apply? */
export function cancelRule(status: JobStatus): "free" | "trip_fee" | "none" {
  if (
    status === "quoting" ||
    status === "awaiting_payment" ||
    status === "open"
  )
    return "free";
  if (status === "accepted" || status === "checked_in") return "trip_fee";
  return "none";
}

/** Paid in the last hour and still waiting for a pro: the owner home keeps showing "Paid" (prototype). */
export function recentlyPaid<
  T extends { status: JobStatus; paid_at: string | null },
>(jobs: T[], now: Date = new Date()): T[] {
  const hourAgo = now.getTime() - 3_600_000;
  return jobs.filter(
    (j) =>
      j.status === "open" &&
      !!j.paid_at &&
      new Date(j.paid_at).getTime() > hourAgo,
  );
}

/** Monday 00:00 in Baltimore, for "This week so far". */
export function startOfWeek(now: Date = new Date()): Date {
  const local = new Date(
    now.toLocaleString("en-US", { timeZone: "America/New_York" }),
  );
  const offset = now.getTime() - local.getTime();
  const day = (local.getDay() + 6) % 7; // Monday = 0
  local.setHours(0, 0, 0, 0);
  local.setDate(local.getDate() - day);
  return new Date(local.getTime() + offset);
}

/** Earned this week: jobs closed since Monday that weren't refunded or cancelled. */
export function earnedThisWeek(
  jobs: {
    status: JobStatus;
    closed_at: string | null;
    pro_amount_cents: number;
  }[],
  now: Date = new Date(),
): number {
  const from = startOfWeek(now).getTime();
  return jobs
    .filter((j) => j.closed_at && new Date(j.closed_at).getTime() >= from)
    .filter((j) => !["refunded", "cancelled"].includes(j.status))
    .reduce((sum, j) => sum + j.pro_amount_cents, 0);
}

/**
 * TEMPORARY "late" rule for the Control center's Late tile, until the
 * running-late rules are decided (OPEN_QUESTIONS 5): a paid job counts as late
 * when no pro has checked in this many hours after the owner paid.
 */
export const lateAfterHours: Record<TimingTier, number> = {
  urgent: 12,
  premium: 36,
  standard: 120,
};

export function isLate(
  job: { status: JobStatus; tier: TimingTier; paid_at: string | null },
  now: Date = new Date(),
): boolean {
  if (!job.paid_at || (job.status !== "open" && job.status !== "accepted"))
    return false;
  return (
    now.getTime() - new Date(job.paid_at).getTime() >
    lateAfterHours[job.tier] * 3_600_000
  );
}

export type TeamKind = "dispute" | "late" | "wait" | "review";

/** Which Control center tile a job belongs to, if any. */
export function teamKind(
  job: { status: JobStatus; tier: TimingTier; paid_at: string | null },
  now: Date = new Date(),
): TeamKind | null {
  if (job.status === "disputed") return "dispute";
  if (isLate(job, now)) return "late";
  if (job.status === "awaiting_payment") return "wait";
  if (job.status === "in_review") return "review";
  return null;
}

export const teamTiles: { kind: TeamKind; label: string }[] = [
  { kind: "wait", label: "Waiting on owner" },
  { kind: "review", label: "In 48 hr review" },
  { kind: "dispute", label: "Disputes" },
  { kind: "late", label: "Late" },
];

/** Approved work the owner can still rate: within 7 days of approval, not rated yet (founder's decision C). */
export function toRate<
  T extends {
    id: string;
    status: JobStatus;
    reviewed_at: string | null;
    pro_id: string | null;
  },
>(jobs: T[], rated: ReadonlySet<string>, now: Date = new Date()): T[] {
  const weekAgo = now.getTime() - 7 * 86_400_000;
  return jobs.filter(
    (j) =>
      j.status === "approved" &&
      !!j.pro_id &&
      !!j.reviewed_at &&
      new Date(j.reviewed_at).getTime() > weekAgo &&
      !rated.has(j.id),
  );
}
