"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Pick up and drop showing blocks. The database checks the license, spots and the 24-hour rule. */
const friendly = (m: string) =>
  m.replace(/^.*?: /, "").replace(/\.$/, "") + ".";

export async function pickBlock(id: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("pick_block", { p_block: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return {};
}

export async function dropBlock(id: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("drop_block", { p_block: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return {};
}

/** Renter leads (v1, entered by hand). The database checks the license and that the lead is yours. */
export async function addLead(input: {
  name: string;
  contact: string;
  bedrooms: string;
  budgetMin: string;
  budgetMax: string;
  interestedIn: string;
  note: string;
  test: boolean;
}): Promise<{ error?: string; id?: string }> {
  const cents = (v: string) => {
    const n = Number(v.replace(/[$,\s]/g, ""));
    return v.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  };
  if (!input.name.trim()) return { error: "Add a name." };
  const db = await createClient();
  const { data, error } = await db.rpc("add_agent_lead", {
    p_name: input.name,
    p_contact: input.contact,
    p_bedrooms: input.bedrooms,
    p_budget_min_cents: cents(input.budgetMin),
    p_budget_max_cents: cents(input.budgetMax),
    p_interested_in: input.interestedIn,
    p_note: input.note,
    p_test: input.test,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return { id: data as string };
}

export async function updateLead(
  id: string,
  patch: { status?: string; nurture?: boolean; note?: string },
): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("update_agent_lead", {
    p_id: id,
    p_status: patch.status ?? null,
    p_nurture: patch.nurture ?? null,
    p_note: patch.note ?? null,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return {};
}
