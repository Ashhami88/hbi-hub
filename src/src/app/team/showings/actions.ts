"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Making and cancelling showing blocks (spec 3.5). The database checks the role and every rule. */
export type BlockState = {
  error?: string;
  made?: boolean;
  /** A live block at the same place overlaps (founder, 2026-12-18: warn, let them confirm). */
  overlap?: { blockNo: number; startsAt: string; endsAt: string };
};
const friendly = (m: string) =>
  m.replace(/^.*?: /, "").replace(/\.$/, "") + "." ||
  "Something went wrong. Please try again.";

export async function makeBlock(
  _prev: BlockState,
  f: FormData,
): Promise<BlockState> {
  const dollars = (k: string) =>
    Math.round(Number(String(f.get(k) ?? "0").replace(/[$,\s]/g, "")) * 100);
  const fee = dollars("fee");
  if (!Number.isFinite(fee))
    return { error: "Type the fee as a number, like 450." };
  const db = await createClient();
  if (
    f.get("anyway") !== "1" &&
    f.get("property") &&
    f.get("date") &&
    f.get("start") &&
    f.get("end")
  ) {
    const { data: same } = await db.rpc("overlapping_block", {
      p_property: String(f.get("property")),
      p_unit: String(f.get("unit") ?? "") || null,
      p_day: String(f.get("date")),
      p_start: String(f.get("start")),
      p_end: String(f.get("end")),
    });
    const b = (
      same as { block_no: number; starts_at: string; ends_at: string }[] | null
    )?.[0];
    if (b)
      return {
        overlap: {
          blockNo: b.block_no,
          startsAt: b.starts_at,
          endsAt: b.ends_at,
        },
      };
  }
  const { error } = await db.rpc("create_showing_block", {
    p_property: String(f.get("property") ?? "") || null,
    p_unit: String(f.get("unit") ?? "") || null,
    p_date: String(f.get("date") ?? "") || null,
    p_start: String(f.get("start") ?? "") || null,
    p_end: String(f.get("end") ?? "") || null,
    p_spots: Number(f.get("spots") ?? 0),
    p_fee_cents: fee,
    p_bonus_cents: f.get("bonus") ? dollars("bonusAmount") : 0,
    p_note: String(f.get("note") ?? "").slice(0, 300),
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/showings");
  return { made: true };
}

export async function cancelBlock(id: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("cancel_showing_block", {
    p_block: id,
    p_reason: "Cancelled in the Showings tab",
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/showings");
  return {};
}

/** Admin: agents who had a block at this property (to pick who gets the fee). */
export async function agentsForProperty(property: string): Promise<{
  agents: { agent_id: string; full_name: string; fee_cents: number }[];
}> {
  const db = await createClient();
  const { data } = await db.rpc("rental_agents", { p_property: property });
  return {
    agents: (data ?? []) as {
      agent_id: string;
      full_name: string;
      fee_cents: number;
    }[],
  };
}

export type FeeState = { error?: string; done?: string };
/** Admin: a unit rented. Records the SAMPLE leasing fee (record only, no payout). */
export async function recordFee(
  _prev: FeeState,
  f: FormData,
): Promise<FeeState> {
  const fee = Math.round(
    Number(String(f.get("fee") ?? "").replace(/[$,\s]/g, "")) * 100,
  );
  if (!Number.isFinite(fee))
    return { error: "Type the fee as a number, like 450." };
  const db = await createClient();
  const { error } = await db.rpc("record_leasing_fee", {
    p_property: String(f.get("property") ?? "") || null,
    p_unit: String(f.get("unit") ?? "") || null,
    p_agent: String(f.get("agent") ?? "") || null,
    p_lease_signed: String(f.get("signed") ?? "") || null,
    p_rent_cleared: String(f.get("cleared") ?? "") || null,
    p_fee_cents: fee,
    p_note: String(f.get("note") ?? "").slice(0, 300),
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/showings");
  revalidatePath("/team/money");
  return {
    done: "Fee recorded as SAMPLE. No money moves; payouts go through HBI's broker.",
  };
}
