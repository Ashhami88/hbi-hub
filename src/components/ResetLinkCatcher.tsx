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
    // The tiny script in <head> saved the address's "#..." part before the
    // app moved the visitor to another page and dropped it.
    let hash = window.location.hash.replace(/^#/, "");
    try {
      hash = hash || sessionStorage.getItem("hbi_reset") || "";
      sessionStorage.removeItem("hbi_reset");
    } catch {
      /* private mode: fall back to the address bar only */
    }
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
