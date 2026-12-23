import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Wrong-password limit per person (Phase 8 security review): 5 wrong tries
 * within 15 minutes, then that email waits 15 minutes. The database keeps only
 * a hash of the email, never the email itself.
 */
export const MAX_TRIES = 5;

export function triesKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

/** Minutes this email must still wait before trying again (0 = may try now). */
export async function minutesToWait(email: string): Promise<number> {
  const { data, error } = await createAdminClient().rpc("sign_in_wait", {
    p_key: triesKey(email),
  });
  // If the check itself fails, don't lock everyone out; Supabase's own limit still applies.
  if (error) {
    console.error("sign_in_wait failed", error.message);
    return 0;
  }
  return Math.ceil(Number(data ?? 0) / 60);
}

export async function recordWrongPassword(email: string): Promise<void> {
  const { error } = await createAdminClient().rpc("sign_in_failed", {
    p_key: triesKey(email),
  });
  if (error) console.error("sign_in_failed failed", error.message);
}

export async function clearWrongPasswords(email: string): Promise<void> {
  const { error } = await createAdminClient().rpc("sign_in_ok", {
    p_key: triesKey(email),
  });
  if (error) console.error("sign_in_ok failed", error.message);
}
