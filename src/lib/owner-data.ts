import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ResidentRow } from "@/lib/portfolio";
import type { PropertyFinancials } from "@/lib/financials";
import type { NotificationRow } from "@/lib/requests";
import type {
  JobRoute,
  JobStatus,
  RepairIssue,
  TimingTier,
} from "@/config/repairs";

/**
 * Everything the owner screens read. Each query runs as the signed-in owner,
 * so the database rules decide what comes back: only their own properties,
 * units and jobs.
 */

export type OwnerJob = {
  id: string;
  job_no: number;
  title: string;
  issue: RepairIssue;
  tier: TimingTier;
  route: JobRoute;
  status: JobStatus;
  owner_note: string;
  pro_amount_cents: number;
  fee_percent: number;
  fee_cents: number;
  total_cents: number;
  auto_approved: boolean;
  requested_at: string;
  paid_at: string | null;
  accepted_at: string | null;
  checked_in_at: string | null;
  closed_at: string | null;
  review_deadline: string | null;
  quotes_close_at: string | null;
  reviewed_at: string | null;
  cancelled_at: string | null;
  pro_id: string | null;
  /** Locked onto the job when it was sent. null/undefined = treated as on. */
  review_auto_approve?: boolean | null;
  clarification_asked_at?: string | null;
  property: { id: string; name: string } | null;
  unit: { label: string } | null;
};

export type OwnerProperty = {
  id: string;
  name: string;
  area: string;
  address: string | null;
  photo_url: string | null;
  units: { id: string; label: string }[];
};

export type OwnerSettings = {
  plan: "standard" | "premium";
  autoApproveLimitCents: number;
  /** Auto-approve finished work after 48 h of silence. On by default. */
  autoApproveReviews: boolean;
  /** Days after approval an owner can still report a problem (TEST value). */
  problemWindowDays: number;
};

const jobColumns =
  "id, job_no, title, issue, tier, route, status, owner_note, pro_amount_cents, fee_percent, fee_cents, total_cents, auto_approved, " +
  "requested_at, quotes_close_at, paid_at, accepted_at, checked_in_at, closed_at, review_deadline, reviewed_at, cancelled_at, pro_id, review_auto_approve, clarification_asked_at, " +
  "property:properties(id, name), unit:units(label)";

export async function getOwnerSettings(userId: string): Promise<OwnerSettings> {
  const db = await createClient();
  const { data } = await db
    .from("owner_profiles")
    .select("plan, auto_approve_limit_cents, auto_approve_reviews")
    .eq("user_id", userId)
    .maybeSingle();
  const { data: app } = await db.from("app_settings").select("problem_window_days").eq("id", 1).maybeSingle();
  return {
    autoApproveReviews: data?.auto_approve_reviews ?? true,
    problemWindowDays: Number(app?.problem_window_days ?? 7),
    plan: (data?.plan as OwnerSettings["plan"]) ?? "standard",
    autoApproveLimitCents: data?.auto_approve_limit_cents ?? 7500,
  };
}

/** The signed-in person's id. Owner screens always filter to it, even for admins who can read everything. */
async function myId(db: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const { data } = await db.auth.getUser();
  return data.user?.id ?? "00000000-0000-0000-0000-000000000000";
}

export async function getOwnerProperties(): Promise<OwnerProperty[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("properties")
    .select("id, name, area, address, photo_url, units(id, label)")
    .eq("owner_id", await myId(db))
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    ...p,
    units: [...(p.units ?? [])].sort((a, b) => a.label.localeCompare(b.label)),
  })) as OwnerProperty[];
}

/** Residents of the signed-in owner's own units (database rule plus an explicit filter). */
export async function getOwnerResidents(): Promise<ResidentRow[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("residents")
    .select("unit_id, full_name, monthly_rent_cents, lease_end, moved_out_at, units!inner(properties!inner(owner_id))")
    .eq("units.properties.owner_id", await myId(db));
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    unit_id: r.unit_id,
    full_name: r.full_name,
    monthly_rent_cents: r.monthly_rent_cents,
    lease_end: r.lease_end,
    moved_out_at: r.moved_out_at,
  })) as ResidentRow[];
}

/** The owner's own typed-in property numbers, by property id. The database only returns rows for their own properties. */
export async function getOwnerFinancials(): Promise<Record<string, PropertyFinancials>> {
  const db = await createClient();
  const { data, error } = await db
    .from("property_financials")
    .select(
      "property_id, purchase_price_cents, purchase_date, mortgage_balance_cents, est_value_cents, est_value_as_of, est_value_source, other_costs_yearly_cents, properties!inner(owner_id)",
    )
    .eq("properties.owner_id", await myId(db));
  if (error) throw new Error(error.message);
  return Object.fromEntries(
    (data ?? []).map((r) => [r.property_id as string, r as unknown as PropertyFinancials]),
  );
}

export async function getOwnerJobs(): Promise<OwnerJob[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("jobs")
    .select(jobColumns)
    .eq("owner_id", await myId(db))
    .order("requested_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as OwnerJob[];
}

export async function getOwnerJob(id: string): Promise<OwnerJob | null> {
  const db = await createClient();
  const { data } = await db
    .from("jobs")
    .select(jobColumns)
    .eq("id", id)
    .eq("owner_id", await myId(db))
    .maybeSingle();
  return (data as unknown as OwnerJob) ?? null;
}

/** The pro's first name once they accept (spec 3.3 tracker: "owner sees who"). */
export async function getProName(proId: string | null): Promise<string | null> {
  if (!proId) return null;
  const db = await createClient();
  const { data } = await db.rpc("pro_name_for_owner", { p_pro: proId });
  return (data as string | null) ?? null;
}

export async function getRepairPricing() {
  const db = await createClient();
  const [prices, settings] = await Promise.all([
    db.from("repair_prices").select("issue, pro_amount_cents"),
    db
      .from("app_settings")
      .select("repair_fee_percent, trip_fee_cents, quote_window_minutes")
      .single(),
  ]);
  if (prices.error) throw new Error(prices.error.message);
  if (settings.error) throw new Error(settings.error.message);
  return {
    prices: Object.fromEntries(
      (prices.data ?? []).map((p) => [p.issue, p.pro_amount_cents]),
    ) as Record<RepairIssue, number>,
    feePercent: Number(settings.data.repair_fee_percent),
    tripFeeCents: settings.data.trip_fee_cents as number,
    quoteHours: Math.round((settings.data.quote_window_minutes as number) / 60),
  };
}

/** Quotes on a "Take bids" job, cheapest first, with each pro's Network rating and checks. */
export type OwnerQuote = {
  quote_id: string;
  pro_id: string;
  pro_name: string;
  amount_cents: number;
  fee_cents: number;
  total_cents: number;
  avg_stars: number | null;
  reviews: number;
  jobs_done: number;
  license_checked: boolean;
  insured: boolean;
  background_checked: boolean;
  sent_at: string;
  picked: boolean;
};

export async function getJobQuotes(jobId: string): Promise<OwnerQuote[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("job_quotes_for_owner", {
    p_job: jobId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as OwnerQuote[];
}

export { getJobPhotos, type JobPhoto } from "@/lib/job-photos";

/** The pro's public-facing card for the owner: name, business, trades and the three checks with dates. */
export type ProCard = {
  name: string;
  business: string | null;
  trades: string[];
  licenseCheckedAt: string | null;
  licenseExpiresOn: string | null;
  insuredCheckedAt: string | null;
  insuredExpiresOn: string | null;
  backgroundCheckedAt: string | null;
};

export async function getProCard(proId: string | null): Promise<ProCard | null> {
  if (!proId) return null;
  const db = await createClient();
  const [name, ver] = await Promise.all([
    db.rpc("pro_name_for_owner", { p_pro: proId }),
    db.rpc("pro_verification_for_owner", { p_pro: proId }),
  ]);
  const v = ((ver.data ?? []) as {
    business_name: string | null;
    trades: string[] | null;
    license_checked_at: string | null;
    license_expires_on: string | null;
    insured_checked_at: string | null;
    insured_expires_on: string | null;
    background_checked_at: string | null;
  }[])[0];
  return {
    name: (name.data as string | null) ?? "Your professional",
    business: v?.business_name ?? null,
    trades: v?.trades ?? [],
    licenseCheckedAt: v?.license_checked_at ?? null,
    licenseExpiresOn: v?.license_expires_on ?? null,
    insuredCheckedAt: v?.insured_checked_at ?? null,
    insuredExpiresOn: v?.insured_expires_on ?? null,
    backgroundCheckedAt: v?.background_checked_at ?? null,
  };
}

/** The owner's newest job notifications (the database only returns the signed-in person's own). */
export async function getOwnerNotifications(limit = 12): Promise<NotificationRow[]> {
  const db = await createClient();
  const { data } = await db.rpc("my_job_notifications", { p_limit: limit });
  return (data ?? []) as NotificationRow[];
}

/** Tenant problems HBI is still looking at, on this owner's units. Runs as the owner, so the database limits it to their own. */
export async function getOwnerTenantReports(): Promise<import("@/lib/owner-tickets").OwnerReport[]> {
  const db = await createClient();
  const { data } = await db
    .from("tenant_reports")
    .select("id, ticket_no, issue, created_at, unit:units(label, property:properties(name))")
    .eq("status", "with_hbi")
    .order("created_at", { ascending: false });
  type Row = {
    id: string;
    ticket_no: number;
    issue: string;
    created_at: string;
    unit: { label: string; property: { name: string } | null } | null;
  };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    ticket_no: r.ticket_no,
    issue: r.issue,
    created_at: r.created_at,
    place: [r.unit?.property?.name, r.unit?.label].filter(Boolean).join(" · "),
  }));
}
