"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type AgentProfileState = { error?: string; done?: string };

const types: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function saveAgentProfile(_prev: AgentProfileState, fd: FormData): Promise<AgentProfileState> {
  const bio = String(fd.get("bio") ?? "").trim();
  const phone = String(fd.get("phone") ?? "").trim();
  const areas = String(fd.get("areas") ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  if (bio.length > 600) return { error: "About Me is over 600 characters." };
  if (phone.length > 30) return { error: "That phone number is too long." };
  if (areas.length > 12 || areas.some((a) => a.length > 40)) return { error: "Use up to 12 short areas, separated by commas." };
  const db = await createClient();
  const { error } = await db.rpc("save_my_agent_profile", { p_bio: bio, p_phone: phone, p_areas: areas });
  if (error) return { error: "Couldn't save. Please try again." };
  revalidatePath("/agent", "layout");
  return { done: "Saved." };
}

export async function uploadAgentAvatar(_prev: AgentProfileState, fd: FormData): Promise<AgentProfileState> {
  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a picture first." };
  const ext = types[file.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP picture." };
  if (file.size > 3 * 1024 * 1024) return { error: "That picture is over 3 MB. Choose a smaller one." };
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Please sign in again." };
  const { data: old } = await db.from("agent_profiles").select("avatar_path").eq("user_id", uid).maybeSingle();
  const path = `${uid}/avatar-${Date.now()}.${ext}`;
  const up = await db.storage.from("agent-avatars").upload(path, file, { contentType: file.type });
  if (up.error) return { error: "The picture couldn't be uploaded. Try again." };
  const saved = await db.rpc("set_my_agent_avatar", { p_path: path });
  if (saved.error) {
    await db.storage.from("agent-avatars").remove([path]);
    return { error: "Only a signed-in agent can set a picture." };
  }
  if (old?.avatar_path) await db.storage.from("agent-avatars").remove([old.avatar_path]);
  revalidatePath("/agent", "layout");
  return { done: "Picture saved." };
}

export async function removeAgentAvatar(): Promise<AgentProfileState> {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Please sign in again." };
  const { data: old } = await db.from("agent_profiles").select("avatar_path").eq("user_id", uid).maybeSingle();
  const saved = await db.rpc("set_my_agent_avatar", { p_path: null });
  if (saved.error) return { error: "The picture couldn't be removed." };
  if (old?.avatar_path) await db.storage.from("agent-avatars").remove([old.avatar_path]);
  revalidatePath("/agent", "layout");
  return { done: "Picture removed." };
}
