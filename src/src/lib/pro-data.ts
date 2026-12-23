import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BoardJob, MyQuote } from "@/config/board";
import type { JobStatus, RepairIssue, TimingTier } from "@/config/repairs";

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
    .select("id, job_no, title, status, pro_amount_cents, closed_at")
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
