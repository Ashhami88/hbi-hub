import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, TeamRole } from "@/config/sides";

export type CurrentUser = {
  id: string;
  fullName: string;
  roles: AppRole[];
  teamRole: TeamRole | null;
  /** Department ids this person may open (department_members, plus all for Admin / Full Access). */
  departmentIds: string[];
  fullAccess: boolean;
};

/**
 * Who is signed in, and which sides they may open. Reads through the
 * signed-in person's own database access, so the role rows come back only if
 * the database rules allow it. Returns null when nobody is signed in.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Sign-in checks use the clock (token expiry), so they always run per request.
  await io();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profile, roles, team, depts] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase
      .from("team_members")
      .select("team_role, full_access")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("my_departments"),
  ]);

  return {
    id: user.id,
    fullName: profile.data?.full_name ?? "",
    roles: (roles.data ?? []).map((r) => r.role as AppRole),
    teamRole: (team.data?.team_role as TeamRole | undefined) ?? null,
    departmentIds: ((depts.data ?? []) as { id: string }[]).map((d) => d.id),
    fullAccess: team.data?.full_access === true,
  };
});
