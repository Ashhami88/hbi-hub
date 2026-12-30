import { createClient } from "@/lib/supabase/server";

export type Campaign = { id: string; name: string; goal: string; status: "active" | "scheduled" | "ended"; reach: number; leads: number };
export type Post = { id: string; title: string; channel: string; post_date: string };
export type Task = { id: string; title: string; due: string | null; done: boolean };
export type Summary = {
  leads_needs_person: number; leads_claimed: number; leads_nurturing: number;
  leads_showing: number; leads_closed: number; owner_waiting: number; owner_approved: number;
};

/** Everything the Marketing screens read. The database limits it to the Marketing team. */
export async function loadMarketing() {
  const db = await createClient();
  const [c, p, t, s] = await Promise.all([
    db.from("marketing_campaigns").select("id, name, goal, status, reach, leads").order("created_at", { ascending: false }),
    db.from("marketing_posts").select("id, title, channel, post_date").order("post_date", { ascending: true }),
    db.from("marketing_tasks").select("id, title, due, done").order("done").order("due", { ascending: true, nullsFirst: false }),
    db.rpc("marketing_summary"),
  ]);
  return {
    campaigns: (c.data ?? []) as Campaign[],
    posts: (p.data ?? []) as Post[],
    tasks: (t.data ?? []) as Task[],
    summary: (s.data ?? null) as Summary | null,
  };
}
