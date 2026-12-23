import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { JobStatus, RepairIssue, TimingTier } from "@/config/repairs";
import type { TenantReportStatus } from "@/config/tenant";

/**
 * Everything the tenant screens read. Each query runs as the signed-in
 * tenant, so the database decides: only their own home, reports, jobs on
 * their unit (no money), and updates sent to them.
 */

export type TenantHome = {
  resident_id: string;
  full_name: string;
  unit_label: string;
  property_name: string;
  monthly_rent_cents: number;
  due_day: number;
  setup_done_at: string | null;
  details_confirmed_at: string | null;
  notices_set_at: string | null;
  notices_email: boolean;
  emergency_seen_at: string | null;
  email: string;
};

export type TenantJob = {
  job_id: string;
  title: string;
  issue: RepairIssue;
  status: JobStatus;
  tier: TimingTier;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  cancelled_at: string | null;
  pro_name: string | null;
  tenant_report_id: string | null;
  ticket_no: number | null;
};

export type TenantReport = {
  id: string;
  ticket_no: number;
  issue: RepairIssue;
  details: string;
  photo_path: string | null;
  came_back_job_id: string | null;
  status: TenantReportStatus;
  job_id: string | null;
  hbi_note: string;
  handled_at: string | null;
  created_at: string;
};

export type TenantUpdate = {
  id: string;
  kind: "announcement" | "notice" | "form";
  title: string;
  body: string;
  created_at: string;
  signed_at: string | null;
  acknowledged_at: string | null;
};

export async function getTenantHome(): Promise<TenantHome | null> {
  const db = await createClient();
  const { data } = await db.rpc("my_home");
  return ((data as TenantHome[] | null) ?? [])[0] ?? null;
}

export async function getTenantJobs(): Promise<TenantJob[]> {
  const db = await createClient();
  const { data } = await db.rpc("tenant_jobs");
  return (data as TenantJob[] | null) ?? [];
}

export async function getTenantReports(): Promise<TenantReport[]> {
  const db = await createClient();
  const { data } = await db
    .from("tenant_reports")
    .select(
      "id, ticket_no, issue, details, photo_path, came_back_job_id, status, job_id, hbi_note, handled_at, created_at",
    )
    .order("created_at", { ascending: false });
  return (data as TenantReport[] | null) ?? [];
}

/** A 1-hour link to a report's photo, or null. Storage rules decide who may open it. */
export async function getReportPhotoUrl(
  path: string | null,
): Promise<string | null> {
  if (!path) return null;
  const db = await createClient();
  const { data } = await db.storage
    .from("report-photos")
    .createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/** Updates sent to this tenant, newest first, with their own signed and Got it times. */
export async function getTenantUpdates(): Promise<TenantUpdate[]> {
  const db = await createClient();
  const [ups, sigs, receipts] = await Promise.all([
    db
      .from("updates")
      .select("id, kind, title, body, created_at")
      .order("created_at", { ascending: false }),
    db.from("signatures").select("update_id, signed_at"),
    db.from("update_receipts").select("update_id, acknowledged_at"),
  ]);
  const signed = new Map(
    (sigs.data ?? []).map((s) => [
      s.update_id as string,
      s.signed_at as string,
    ]),
  );
  const acked = new Map(
    (receipts.data ?? []).map((r) => [
      r.update_id as string,
      r.acknowledged_at as string | null,
    ]),
  );
  return (
    (ups.data ?? []) as Omit<TenantUpdate, "signed_at" | "acknowledged_at">[]
  ).map((u) => ({
    ...u,
    signed_at: signed.get(u.id) ?? null,
    acknowledged_at: acked.get(u.id) ?? null,
  }));
}

/**
 * One repair as the tenant sees it: a report they sent (maybe turned into a
 * job), or a job the owner or HBI booked on their unit.
 */
export type TenantRepair = {
  key: string; // "r-<report id>" or "j-<job id>"
  title: string;
  report: TenantReport | null;
  job: TenantJob | null;
  ticket_no: number | null;
  started_at: string;
};

export function mergeRepairs(
  reports: TenantReport[],
  jobs: TenantJob[],
  issueLabel: (i: string) => string,
): TenantRepair[] {
  const jobsById = new Map(jobs.map((j) => [j.job_id, j]));
  const used = new Set<string>();
  const out: TenantRepair[] = reports.map((r) => {
    const job = r.job_id ? (jobsById.get(r.job_id) ?? null) : null;
    if (job) used.add(job.job_id);
    return {
      key: `r-${r.id}`,
      title: r.details ? firstLine(r.details) : issueLabel(r.issue),
      report: r,
      job,
      ticket_no: r.ticket_no,
      started_at: r.created_at,
    };
  });
  for (const j of jobs) {
    if (used.has(j.job_id)) continue;
    out.push({
      key: `j-${j.job_id}`,
      title: j.title,
      report: null,
      job: j,
      ticket_no: j.ticket_no,
      started_at: j.requested_at,
    });
  }
  return out.sort((a, b) => b.started_at.localeCompare(a.started_at));
}

function firstLine(text: string) {
  const line = text.split("\n")[0].trim();
  return line.length > 48 ? `${line.slice(0, 47)}…` : line;
}

export type TenantSignature = {
  typed_name: string;
  form_title: string;
  form_body: string;
  agreed_text: string;
  signed_at: string;
};

/** The tenant's own signed copy of a form, if they signed it. */
export async function getMySignature(
  updateId: string,
): Promise<TenantSignature | null> {
  const db = await createClient();
  const { data } = await db
    .from("signatures")
    .select("typed_name, form_title, form_body, agreed_text, signed_at")
    .eq("update_id", updateId)
    .maybeSingle();
  return (data as TenantSignature | null) ?? null;
}
