"use client";

import { useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  supabasePublishableKey,
  supabaseUrl,
} from "@/lib/supabase/env";

/**
 * Password-reset emails land here with the sign-in proof in the address after
 * the "#". Only the browser can read that part, so this signs the person in
 * and sends them to "Create your password". It works in any browser, which is
 * why the reset email no longer depends on where it was requested.
 */
export function ResetLinkCatcher() {
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.includes("access_token")) return;
    const p = new URLSearchParams(hash);
    const access_token = p.get("access_token");
    const refresh_token = p.get("refresh_token");
    if (!access_token || !refresh_token || p.get("type") !== "recovery") return;
    const supabase = createBrowserClient(supabaseUrl, supabasePublishableKey);
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      window.location.replace(
        error ? "/sign-in?link=expired" : "/set-password",
      );
    });
  }, []);
  return null;
}
