"use server";

import { createClient } from "@/lib/supabase/server";

export type MoneySummary = {
  owner_funds_in: number;
  hbi_fees: number;
  paid_to_pros: number;
  refunds: number;
  trip_fees: number;
  held_at_end: number;
  processing_costs: number;
  hbi_net: number;
};

export type JobBreakdownRow = {
  job_id: string;
  job_no: number;
  title: string;
  status: string;
  owner_charge_cents: number;
  pro_pay_cents: number;
  hbi_fee_cents: number;
  processing_cost_cents: number;
  hbi_net_cents: number;
  fee_percent: number;
};

export async function loadJobBreakdown(): Promise<JobBreakdownRow[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("job_money_breakdown", { p_limit: 200 });
  if (error || !data) return [];
  return (data as JobBreakdownRow[]).map((r) => ({
    ...r,
    job_no: Number(r.job_no),
    owner_charge_cents: Number(r.owner_charge_cents),
    pro_pay_cents: Number(r.pro_pay_cents),
    hbi_fee_cents: Number(r.hbi_fee_cents),
    processing_cost_cents: Number(r.processing_cost_cents),
    hbi_net_cents: Number(r.hbi_net_cents),
    fee_percent: Number(r.fee_percent),
  }));
}

export async function loadMoneySummary(
  from: string | null,
  to: string,
): Promise<MoneySummary | null> {
  const toTime = Date.parse(to);
  const fromTime = from === null ? null : Date.parse(from);
  if (
    !Number.isFinite(toTime) ||
    (fromTime !== null && (!Number.isFinite(fromTime) || fromTime >= toTime))
  ) return null;

  const db = await createClient();
  const { data, error } = await db.rpc("money_summary_for", {
    p_from: from,
    p_to: to,
  });
  if (error || !data?.[0]) return null;
  const row = data[0] as MoneySummary;
  return {
    owner_funds_in: Number(row.owner_funds_in),
    hbi_fees: Number(row.hbi_fees),
    paid_to_pros: Number(row.paid_to_pros),
    refunds: Number(row.refunds),
    trip_fees: Number(row.trip_fees),
    held_at_end: Number(row.held_at_end),
    processing_costs: Number(row.processing_costs),
    hbi_net: Number(row.hbi_net),
  };
}
