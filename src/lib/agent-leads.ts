import { createClient } from "@/lib/supabase/server";
import type { Lead } from "@/config/agent-leads";

const cols = "id,name,contact,bedrooms,budget_min_cents,budget_max_cents,interested_in,status,nurture,note,is_test,created_at";

/** The signed-in agent's own leads (the database also limits this to their own). */
export async function getMyLeads(userId: string): Promise<Lead[]> {
  const db = await createClient();
  const { data } = await db.from("agent_leads").select(cols).eq("agent_id", userId).order("created_at", { ascending: false });
  return (data ?? []) as Lead[];
}

export async function getMyLead(userId: string, id: string): Promise<Lead | null> {
  const db = await createClient();
  const { data } = await db.from("agent_leads").select(cols).eq("agent_id", userId).eq("id", id).maybeSingle();
  return (data as Lead | null) ?? null;
}
