"use server";

import { readFileSync } from "node:fs";
import path from "node:path";
import { headers } from "next/headers";
import { isTrustedDevice } from "@/lib/trusted-device";
import { isStagingTest, testSignInAllowed } from "@/lib/staging";
import { redirect } from "next/navigation";
import { getSide } from "@/config/sides";
import { createClient } from "@/lib/supabase/server";

/**
 * Development and the staging test copy only: one-click sign-in to the FAKE test accounts made by
 * scripts/seed.ts, so the founder can try each side without copying the test
 * password. Refuses outright outside `next dev`; only these emails work; the
 * password is read from .env.test.local on this computer and never sent to
 * the browser.
 */
const testAccounts = {
  owner: "test.owner@example.com",
  pro: "test.pro@example.com",
  team: "test.team@example.com",
  "team-ops": "test.ops@example.com",
  "team-leasing": "test.leasing@example.com",
  "team-books": "test.books@example.com",
  tenant: "test.tenant@example.com",
  agent: "test.agent@example.com",
} as const;

export type DevState = { error?: string };


export async function devSignIn(
  _prev: DevState,
  formData: FormData,
): Promise<DevState> {
  if (!testSignInAllowed)
    return { error: "Test sign-in only works on the development computer." };
  // The staging copy is reached over the internet, so it is locked by its
  // passcode instead (see src/proxy.ts); the same-Wi-Fi check is for dev only.
  if (!isStagingTest && !isTrustedDevice((await headers()).get("x-forwarded-for")))
    return {
      error: "Test sign-in only works on this computer or a phone on the same Wi-Fi.",
    };
  const role = String(formData.get("role") ?? "") as keyof typeof testAccounts;
  const email = testAccounts[role];
  if (!email) return { error: "Pick a test account." };

  let password: string | undefined;
  try {
    const file = readFileSync(
      path.join(process.cwd(), ".env.test.local"),
      "utf8",
    );
    password = file
      .match(/^TEST_USER_PASSWORD=(.*)$/m)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, "");
  } catch {
    password = undefined;
  }
  // On the staging copy the test password is an environment setting.
  if (!password && isStagingTest) password = process.env.TEST_USER_PASSWORD;
  if (!password)
    return {
      error:
        "The test password file is missing. Ask Claude to set it up again.",
    };

  const supabase = await createClient();
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error)
    return {
      error:
        "The test account didn't sign in. Ask Claude to reset the test accounts.",
    };
  redirect(getSide(role.split("-")[0])!.path);
}
