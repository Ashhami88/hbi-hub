/** Supabase settings from `.env.local`. The publishable key is safe in the browser. */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** True once the founder has pasted the project URL and publishable key. */
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey,
);

export function requireSupabaseConfig() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not set up yet. Add the project URL and publishable key to .env.local.",
    );
  }
}
