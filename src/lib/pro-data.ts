import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BoardJob, MyQuote } from "@/config/board";
import { startOfWeek, type JobStatus, type RepairIssue, type TimingTier } from "@/config/repairs";

/**
 * Everything the pro screens read. Each call runs as the signed-in pro, so
 * the database decides what comes back: open offers show the area only;
 * the address after accepting; the lockbox code only after checking in.
 */

export type Offer = {
  job_id: string;
  job_no: number;
  title: string;
  issue: RepairIssue;
  tier: TimingTier;
  pro_amount_cents: number;
  area: string;
};

export type ProJobSummary = {
  id: string;
  job_no: number;
  title: string;
  status: JobStatus;
  pro_amount_cents: number;
  accepted_at?: string | null;
  closed_at: string | null;
};

export type ProJobDetails = {
  job_id: string;
  title: string;
  status: JobStatus;
  tier: TimingTier;
  pro_amount_cents: number;
  address: string;
  area: string;
  unit_label: string | null;
  owner_note: string;
  tenant_note: string;
  entry_note: string;
  lockbox_code: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  review_deadline: string | null;
};

export async function getOpenOffers(): Promise<Offer[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("list_open_offers");
  if (error) throw new Error(error.message);
  return (data ?? []) as Offer[];
}

/** Every open job this pro may take or quote on (area only, never the address). */
export async function getJobBoard(): Promise<BoardJob[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("job_board");
  if (error) throw new Error(error.message);
  return (data ?? []) as BoardJob[];
}

export async function getMyQuotes(): Promise<MyQuote[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("my_quotes");
  if (error) throw new Error(error.message);
  return (data ?? []) as MyQuote[];
}

/** The pro's own jobs, newest first (the jobs table holds no address). */
export async function getMyJobs(proId: string): Promise<ProJobSummary[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("jobs")
    .select("id, job_no, title, status, pro_amount_cents, accepted_at, closed_at")
    .eq("pro_id", proId)
    .order("accepted_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ProJobSummary[];
}

export async function getProJob(jobId: string): Promise<ProJobDetails | null> {
  const db = await createClient();
  const { data, error } = await db.rpc("job_details_for_pro", { p_job: jobId });
  if (error) return null;
  return ((data ?? []) as ProJobDetails[])[0] ?? null;
}

export type MoneyLine = {
  key: string;
  at: string;
  kind: "paid" | "review" | "trip_fee" | "refunded";
  title: string;
  note: string;
  jobTitle: string;
  amount_cents: number;
};

/**
 * The pro's money timeline: what was paid to them, what is waiting in the
 * 48-hour owner review, and trip fees. The database shows a pro only the
 * ledger lines paid to them, so HBI's fee never appears here.
 */
export async function getMoneyTimeline(proId: string): Promise<MoneyLine[]> {
  const db = await createClient();
  const [ledger, review] = await Promise.all([
    db
      .from("ledger_entries")
      .select("id, kind, amount_cents, reason, created_at, jobs(title)")
      .in("kind", ["pay_pro", "trip_fee_to_pro"])
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("jobs")
      .select("id, title, pro_amount_cents, review_deadline, closed_at")
      .eq("pro_id", proId)
      .eq("status", "in_review"),
  ]);
  if (ledger.error) throw new Error(ledger.error.message);
  if (review.error) throw new Error(review.error.message);

  const lines: MoneyLine[] = [];
  for (const row of ledger.data ?? []) {
    const job = Array.isArray(row.jobs) ? row.jobs[0] : row.jobs;
    const trip = row.kind === "trip_fee_to_pro";
    lines.push({
      key: `l${row.id}`,
      at: row.created_at,
      kind: trip ? "trip_fee" : "paid",
      title: trip ? "Trip fee" : "Paid to you",
      note: [job?.title, row.reason].filter(Boolean).join(" · "),
      jobTitle: job?.title ?? "Other",
      amount_cents: row.amount_cents,
    });
  }
  for (const j of review.data ?? []) {
    lines.push({
      key: `r${j.id}`,
      at: j.closed_at ?? j.review_deadline ?? new Date().toISOString(),
      kind: "review",
      title: "In 48-hour owner review",
      note: j.review_deadline
        ? `${j.title} · pays out by ${new Date(j.review_deadline).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}`
        : j.title,
      jobTitle: j.title,
      amount_cents: j.pro_amount_cents,
    });
  }
  return lines.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** The general service area(s) the pro typed into their own profile. No location tracking. */
export async function getMyServiceArea(proId: string): Promise<string> {
  const db = await createClient();
  const { data } = await db
    .from("pro_profiles")
    .select("area")
    .eq("user_id", proId)
    .maybeSingle();
  return data?.area ?? "";
}

export type EarningsBreakdown = {
  /** Accepted or checked in, or finished and waiting on the owner's 48-hour review. Not earned yet. */
  pending_cents: number;
  /** Owner approved, but the payment to the pro has not been recorded yet. */
  available_cents: number;
  /** Payment to the pro recorded in the money log (job pay plus trip fees), all time. */
  paid_cents: number;
  /** The same, but only lines recorded since Monday 00:00 Baltimore time. */
  paid_week_cents: number;
};

export async function getEarningsBreakdown(proId: string): Promise<EarningsBreakdown> {
  const db = await createClient();
  const [jobs, ledger] = await Promise.all([
    db
      .from("jobs")
      .select("id, status, pro_amount_cents")
      .eq("pro_id", proId)
      .in("status", ["accepted", "checked_in", "in_review", "approved"]),
    db
      .from("ledger_entries")
      .select("job_id, kind, amount_cents, created_at")
      .in("kind", ["pay_pro", "trip_fee_to_pro"]),
  ]);
  if (jobs.error) throw new Error(jobs.error.message);
  if (ledger.error) throw new Error(ledger.error.message);
  const paidJobs = new Set(
    (ledger.data ?? []).filter((l) => l.kind === "pay_pro").map((l) => l.job_id),
  );
  let pending = 0;
  let available = 0;
  for (const j of jobs.data ?? []) {
    if (j.status === "approved") {
      if (!paidJobs.has(j.id)) available += j.pro_amount_cents;
    } else pending += j.pro_amount_cents;
  }
  const paid = (ledger.data ?? []).reduce((n, l) => n + l.amount_cents, 0);
  const from = startOfWeek().getTime();
  const paidWeek = (ledger.data ?? [])
    .filter((l) => new Date(l.created_at).getTime() >= from)
    .reduce((n, l) => n + l.amount_cents, 0);
  return {
    pending_cents: pending,
    available_cents: available,
    paid_cents: paid,
    paid_week_cents: paidWeek,
  };
}

export type ProIdentity = {
  full_name: string;
  business_name: string;
  trades: string[];
  bio: string;
  area: string;
  /** License, insurance and background check have all been reviewed by HBI. */
  verified: boolean;
  /** Some, but not all, credential checks are done. */
  partly_verified: boolean;
};

/** What the Home identity card shows, from the pro's own work profile. */
export async function getMyIdentity(fallbackName: string): Promise<ProIdentity> {
  const db = await createClient();
  const { data } = await db.rpc("my_pro_profile");
  const p = (data?.[0] ?? {}) as Record<string, unknown>;
  const checks = [p.license_checked, p.insured, p.background_checked].map(Boolean);
  return {
    full_name: String(p.full_name || fallbackName || ""),
    business_name: String(p.business_name ?? ""),
    trades: Array.isArray(p.trades) ? (p.trades as string[]) : [],
    bio: String(p.bio ?? ""),
    area: String(p.area ?? ""),
    verified: checks.every(Boolean),
    partly_verified: checks.some(Boolean) && !checks.every(Boolean),
  };
}

/** Problems owners reported on this pro's work. Runs as the pro, so the database limits it to their own jobs. */
export async function getMyProblems(): Promise<import("@/lib/pro-tickets").ProProblem[]> {
  const db = await createClient();
  const { data } = await db
    .from("problem_reports")
    .select("id, job_id, reason, created_at, case_status")
    .order("created_at", { ascending: false });
  return (data ?? []) as import("@/lib/pro-tickets").ProProblem[];
}
