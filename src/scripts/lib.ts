/**
 * Shared helpers for the command-line scripts in this folder (seed, invite,
 * database setup). They run on this computer only and read `.env.local`.
 */
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

export function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name} in .env.local. See .env.example.`);
    process.exit(1);
  }
  return value;
}

export function adminClient(): SupabaseClient {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AppRole = "pro" | "owner" | "tenant" | "agent" | "team";
export type TeamRole = "admin" | "operations" | "leasing" | "bookkeeper";

/** Find an account by email (the admin API lists accounts page by page). */
export async function findUserIdByEmail(admin: SupabaseClient, email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Give a person a side (and a team role for HBI team members). Safe to repeat. */
export async function grantRole(
  admin: SupabaseClient,
  userId: string,
  role: AppRole,
  teamRole?: TeamRole,
) {
  const r = await admin.from("user_roles").upsert({ user_id: userId, role });
  if (r.error) throw r.error;
  if (role === "team") {
    if (!teamRole) throw new Error("HBI team members need a team role.");
    const t = await admin.from("team_members").upsert({ user_id: userId, team_role: teamRole });
    if (t.error) throw t.error;
  }
}
