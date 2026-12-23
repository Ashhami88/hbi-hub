import "server-only";
import type { MapProperty } from "@/config/map";
import { createClient } from "@/lib/supabase/server";
import type { JobStatus, RepairIssue, TimingTier } from "@/config/repairs";

/**
 * What the Control center reads. Runs as the signed-in team member. Jobs come
 * through team_jobs(): Admin and Operations only, and the HBI fee and the
 * pro's share come back empty for anyone but Admin (spec 2.2).
 */
export type TeamJob = {
  id: string;
  job_no: number;
  title: string;
  issue: RepairIssue;
  tier: TimingTier;
  status: JobStatus;
  owner_id: string;
  pro_id: string | null;
  /** Admin only; empty for Operations. */
  pro_amount_cents: number | null;
  /** Admin only; empty for Operations. */
  fee_cents: number | null;
  total_cents: number;
  auto_approved: boolean;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  review_deadline: string | null;
  reviewed_at: string | null;
  review_outcome: string | null;
  cancelled_at: string | null;
  updated_at: string;
  property: { name: string; area: string } | null;
  unit: { label: string } | null;
};

export type ProblemReport = {
  job_id: string;
  reason: string;
  note: string;
  photoUrl: string | null;
  created_at: string;
};

type TeamJobRow = Omit<TeamJob, "property" | "unit"> & {
  property_name: string;
  property_area: string;
  unit_label: string | null;
};

export async function getTeamJobs(ids?: string[]): Promise<TeamJob[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("team_jobs", ids ? { p_ids: ids } : {});
  if (error) throw new Error(error.message);
  return ((data ?? []) as TeamJobRow[]).map(
    ({ property_name, property_area, unit_label, ...j }) => ({
      ...j,
      property: { name: property_name, area: property_area },
      unit: unit_label ? { label: unit_label } : null,
    }),
  );
}

export async function getNames(
  ids: (string | null)[],
): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (unique.length === 0) return {};
  const db = await createClient();
  const { data } = await db.rpc("people_names_for_staff", { p_ids: unique });
  return Object.fromEntries(
    ((data ?? []) as { id: string; full_name: string }[]).map((r) => [
      r.id,
      r.full_name,
    ]),
  );
}

/** The newest open problem report on each disputed job, with a 1-hour photo link. */
export async function getOpenReports(
  jobIds: string[],
): Promise<Record<string, ProblemReport>> {
  if (jobIds.length === 0) return {};
  const db = await createClient();
  const { data } = await db
    .from("problem_reports")
    .select("job_id, reason, note, photo_path, created_at")
    .in("job_id", jobIds)
    .is("decision", null)
    .order("created_at");
  const rows = data ?? [];
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
  const signed = paths.length
    ? await db.storage.from("job-photos").createSignedUrls(paths, 3600)
    : { data: [] };
  const urls = new Map(
    (signed.data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]),
  );
  const out: Record<string, ProblemReport> = {};
  for (const r of rows) {
    out[r.job_id] = {
      job_id: r.job_id,
      reason: r.reason,
      note: r.note,
      photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
      created_at: r.created_at,
    };
  }
  return out;
}

export type TeamTenantReport = {
  id: string;
  ticket_no: number;
  issue: RepairIssue;
  details: string;
  created_at: string;
  place: string;
  tenantName: string;
  photoUrl: string | null;
  cameBackTitle: string | null;
  ownerPremium: boolean;
  ownerLimitCents: number;
  totalCents: number | null; // what the owner would pay at the SAMPLE Open call price
  automatedTest: boolean;
};

/** Tenant reports waiting for the team (founder's decision 2026-12-17: they come to HBI first). */
export async function getTenantReportsForTeam(): Promise<TeamTenantReport[]> {
  const db = await createClient();
  const { data } = await db
    .from("tenant_reports")
    .select(
      "id, ticket_no, issue, details, photo_path, created_at, came_back_job_id, resident:residents(full_name), unit:units(label, property:properties(name, owner_id))",
    )
    .eq("status", "with_hbi")
    .order("created_at");
  type Row = {
    id: string;
    ticket_no: number;
    issue: RepairIssue;
    details: string;
    photo_path: string | null;
    created_at: string;
    came_back_job_id: string | null;
    resident: { full_name: string } | null;
    unit: {
      label: string;
      property: { name: string; owner_id: string } | null;
    } | null;
  };
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return [];

  const ownerIds = [
    ...new Set(
      rows
        .map((r) => r.unit?.property?.owner_id)
        .filter((x): x is string => !!x),
    ),
  ];
  const cameBackIds = rows
    .map((r) => r.came_back_job_id)
    .filter((x): x is string => !!x);
  const [owners, prices, settings, cameBack, signed] = await Promise.all([
    db
      .from("owner_profiles")
      .select("user_id, plan, auto_approve_limit_cents")
      .in("user_id", ownerIds),
    db.from("repair_prices").select("issue, pro_amount_cents"),
    db.from("app_settings").select("repair_fee_percent").single(),
    cameBackIds.length
      ? getTeamJobs(cameBackIds).then((data) => ({ data }))
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    db.storage.from("report-photos").createSignedUrls(
      rows.map((r) => r.photo_path).filter((p): p is string => !!p),
      3600,
    ),
  ]);
  const ownerBy = new Map(
    (owners.data ?? []).map((o) => [o.user_id as string, o]),
  );
  const priceBy = new Map(
    (prices.data ?? []).map((p) => [
      p.issue as string,
      p.pro_amount_cents as number,
    ]),
  );
  const pct = Number(settings.data?.repair_fee_percent ?? 0);
  const titleBy = new Map((cameBack.data ?? []).map((j) => [j.id, j.title]));
  const urlBy = new Map(
    (signed.data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]),
  );

  return rows.map((r) => {
    const o = r.unit?.property?.owner_id
      ? ownerBy.get(r.unit.property.owner_id)
      : undefined;
    const pro = priceBy.get(r.issue);
    return {
      id: r.id,
      ticket_no: r.ticket_no,
      issue: r.issue,
      details: r.details,
      created_at: r.created_at,
      place: [r.unit?.property?.name, r.unit?.label]
        .filter(Boolean)
        .join(" · "),
      tenantName: r.resident?.full_name ?? "Tenant",
      photoUrl: r.photo_path ? (urlBy.get(r.photo_path) ?? null) : null,
      cameBackTitle: r.came_back_job_id
        ? (titleBy.get(r.came_back_job_id) ?? "an earlier repair")
        : null,
      ownerPremium: o?.plan === "premium",
      ownerLimitCents:
        (o?.auto_approve_limit_cents as number | undefined) ?? 7500,
      totalCents: pro == null ? null : pro + Math.round((pro * pct) / 100),
      automatedTest: r.unit?.property?.name === "Automated test property",
    };
  });
}

/** Properties with a map spot, and their open jobs (Admin and Operations only). */
export async function getMapProperties(): Promise<MapProperty[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("map_properties");
  if (error) throw new Error(error.message);
  return (data ?? []) as MapProperty[];
}
