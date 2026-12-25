"use client";

import { useEffect } from "react";

/**
 * Sends the visitor onward from the front door. A password-reset link arrives
 * here with its sign-in proof after the "#", which a server redirect would
 * throw away, so this waits for ResetLinkCatcher when that proof is present.
 */
export function RootRedirect({ to }: { to: string }) {
  useEffect(() => {
    if (window.location.hash.includes("access_token=")) return;
    window.location.replace(to);
  }, [to]);
  return null;
}
