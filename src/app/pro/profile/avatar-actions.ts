"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type AvatarState = { error?: string; done?: string };

const types: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function uploadAvatar(
  _prev: AvatarState,
  formData: FormData,
): Promise<AvatarState> {
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0)
    return { error: "Choose a picture first." };
  const ext = types[file.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP picture." };
  if (file.size > 3 * 1024 * 1024)
    return { error: "That picture is over 3 MB. Choose a smaller one." };

  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Please sign in again." };

  const { data: old } = await db
    .from("pro_profiles")
    .select("avatar_path")
    .eq("user_id", uid)
    .maybeSingle();

  const path = `${uid}/avatar-${Date.now()}.${ext}`;
  const up = await db.storage
    .from("pro-avatars")
    .upload(path, file, { contentType: file.type });
  if (up.error) return { error: "The picture couldn't be uploaded. Try again." };

  const saved = await db.rpc("set_my_pro_avatar", { p_path: path });
  if (saved.error) {
    await db.storage.from("pro-avatars").remove([path]);
    return { error: "Only a signed-in pro can set a picture." };
  }
  if (old?.avatar_path) await db.storage.from("pro-avatars").remove([old.avatar_path]);

  revalidatePath("/pro", "layout");
  return { done: "Picture saved." };
}

export async function removeAvatar(): Promise<AvatarState> {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Please sign in again." };
  const { data: old } = await db
    .from("pro_profiles")
    .select("avatar_path")
    .eq("user_id", uid)
    .maybeSingle();
  const saved = await db.rpc("set_my_pro_avatar", { p_path: null });
  if (saved.error) return { error: "The picture couldn't be removed." };
  if (old?.avatar_path) await db.storage.from("pro-avatars").remove([old.avatar_path]);
  revalidatePath("/pro", "layout");
  return { done: "Picture removed." };
}
