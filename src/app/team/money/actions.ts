"use server";

import { createClient } from "@/lib/supabase/server";

export type MoneySummary = {
  owner_funds_in: number;
  hbi_fees: number;
  paid_to_pros: number;
  refunds: number;
  trip_fees: number;
  held_at_end: number;
};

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
  };
}
