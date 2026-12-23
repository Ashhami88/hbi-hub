import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
  requireSupabaseConfig,
  supabasePublishableKey,
  supabaseUrl,
} from "./env";

/**
 * Supabase client for the server, acting as the signed-in person. Every query
 * it makes is limited by the database's row-level security rules.
 * Create a new one per request.
 */
export async function createClient() {
  requireSupabaseConfig();
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Screens can't write cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}
