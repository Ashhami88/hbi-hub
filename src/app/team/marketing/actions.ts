"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Marketing records. The database lets only Admin, Full Access and Marketing members through. */
export type MState = { error?: string; done?: boolean };

const channels = ["instagram", "facebook", "linkedin", "tiktok", "other"];
const statuses = ["active", "scheduled", "ended"];

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const whole = (f: FormData, k: string) => {
  const v = text(f, k);
  if (v === "") return 0;
  const n = Number(v.replace(/,/g, ""));
  return Number.isInteger(n) && n >= 0 && n < 1_000_000_000 ? n : NaN;
};
const fail = (m: string): MState => ({ error: m });

async function finish(error: { message: string } | null, path: string): Promise<MState> {
  if (error) return fail("That didn't save. You may not have access to Marketing.");
  revalidatePath(path);
  revalidatePath("/team/marketing");
  return { done: true };
}

export async function addCampaign(_: MState, f: FormData): Promise<MState> {
  const name = text(f, "name");
  const status = text(f, "status");
  const reach = whole(f, "reach");
  const leads = whole(f, "leads");
  if (!name) return fail("Give the campaign a name.");
  if (!statuses.includes(status)) return fail("Pick a status.");
  if (Number.isNaN(reach) || Number.isNaN(leads)) return fail("Reach and leads must be whole numbers.");
  const db = await createClient();
  const { error } = await db
    .from("marketing_campaigns")
    .insert({ name: name.slice(0, 120), goal: text(f, "goal").slice(0, 200), status, reach, leads });
  return finish(error, "/team/marketing/campaigns");
}

export async function updateCampaign(id: string, patch: { status?: string; reach?: number; leads?: number }) {
  if (patch.status && !statuses.includes(patch.status)) return fail("Pick a status.");
  const db = await createClient();
  const { error } = await db.from("marketing_campaigns").update(patch).eq("id", id);
  return finish(error, "/team/marketing/campaigns");
}

export async function deleteCampaign(id: string) {
  const db = await createClient();
  const { error } = await db.from("marketing_campaigns").delete().eq("id", id);
  return finish(error, "/team/marketing/campaigns");
}

export async function addPost(_: MState, f: FormData): Promise<MState> {
  const title = text(f, "title");
  const channel = text(f, "channel");
  const date = text(f, "date");
  if (!title) return fail("Give the post a title.");
  if (!channels.includes(channel)) return fail("Pick a channel.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Pick a date.");
  const db = await createClient();
  const { error } = await db
    .from("marketing_posts")
    .insert({ title: title.slice(0, 160), channel, post_date: date });
  return finish(error, "/team/marketing/calendar");
}

export async function deletePost(id: string) {
  const db = await createClient();
  const { error } = await db.from("marketing_posts").delete().eq("id", id);
  return finish(error, "/team/marketing/calendar");
}

export async function addTask(_: MState, f: FormData): Promise<MState> {
  const title = text(f, "title");
  const due = text(f, "due");
  if (!title) return fail("Write the task.");
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return fail("Pick a valid date.");
  const db = await createClient();
  const { error } = await db
    .from("marketing_tasks")
    .insert({ title: title.slice(0, 160), due: due || null });
  return finish(error, "/team/marketing/tasks");
}

export async function setTaskDone(id: string, done: boolean) {
  const db = await createClient();
  const { error } = await db.from("marketing_tasks").update({ done }).eq("id", id);
  return finish(error, "/team/marketing/tasks");
}

export async function deleteTask(id: string) {
  const db = await createClient();
  const { error } = await db.from("marketing_tasks").delete().eq("id", id);
  return finish(error, "/team/marketing/tasks");
}
