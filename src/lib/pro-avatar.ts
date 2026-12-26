import "server-only";
import { createClient } from "@/lib/supabase/server";

/** A short-lived link to the signed-in pro's own picture, or null if none is set. */
export async function getMyAvatarUrl(proId: string): Promise<string | null> {
  const db = await createClient();
  const { data } = await db
    .from("pro_profiles")
    .select("avatar_path")
    .eq("user_id", proId)
    .maybeSingle();
  const path = data?.avatar_path;
  if (!path) return null;
  const signed = await db.storage.from("pro-avatars").createSignedUrl(path, 3600);
  return signed.data?.signedUrl ?? null;
}
