import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseConfig, supabaseUrl } from "./env";

/**
 * Supabase client with the SECRET key. It skips the row-level security rules,
 * so use it only on the server, only for jobs the signed-in person may not do
 * themselves (creating accounts, giving roles, recording invites), and only
 * after checking who is asking.
 */
export function createAdminClient() {
  requireSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey)
    throw new Error("SUPABASE_SECRET_KEY is missing from .env.local.");
  return createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
