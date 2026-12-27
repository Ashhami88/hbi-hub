import "server-only";
import { createClient } from "@/lib/supabase/server";

/** The signed-in agent's own saved profile fields and a short-lived link to their picture. */
export async function getMyAgentProfile(userId: string) {
  const db = await createClient();
  const { data } = await db
    .from("agent_profiles")
    .select("license_number,bio,phone,service_areas,avatar_path,license_checked_at,created_at")
    .eq("user_id", userId)
    .maybeSingle();
  let avatarUrl: string | null = null;
  if (data?.avatar_path) {
    const signed = await db.storage.from("agent-avatars").createSignedUrl(data.avatar_path, 3600);
    avatarUrl = signed.data?.signedUrl ?? null;
  }
  return {
    licenseNumber: (data?.license_number as string | undefined) ?? "",
    bio: (data?.bio as string | undefined) ?? "",
    phone: (data?.phone as string | undefined) ?? "",
    areas: (data?.service_areas as string[] | undefined) ?? [],
    licenseCheckedAt: (data?.license_checked_at as string | null | undefined) ?? null,
    addedAt: (data?.created_at as string | undefined) ?? null,
    avatarUrl,
  };
}
