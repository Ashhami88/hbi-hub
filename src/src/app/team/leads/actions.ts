"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Claiming and closing leads. The database checks the role and every rule. */
export type LeadState = { error?: string; done?: boolean };

const friendly = (m: string) =>
  (m.replace(/^.*?: /, "").replace(/\.$/, "") || "Something went wrong. Please try again") + ".";

async function run(fn: string, args: Record<string, string>): Promise<LeadState> {
  const db = await createClient();
  const { error } = await db.rpc(fn, args);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/leads");
  return { done: true };
}

export async function claimLead(id: string) {
  return run("claim_lead", { p_lead: id });
}

export async function markShowingBooked(id: string) {
  return run("mark_lead_showing_booked", { p_lead: id });
}

export async function closeLead(id: string, outcome: string) {
  return run("close_lead", { p_lead: id, p_outcome: outcome });
}
