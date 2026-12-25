"use server";

import { appOrigin } from "@/lib/invite-links";
import { redirect } from "next/navigation";
import { getSide } from "@/config/sides";
import { canOpenSide, homePathFor, isAppRole } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  isSupabaseConfigured,
  supabasePublishableKey,
  supabaseUrl,
} from "@/lib/supabase/env";
import {
  clearWrongPasswords,
  minutesToWait,
  recordWrongPassword,
} from "@/lib/sign-in-limit";

export type FormState = { error?: string; message?: string };

const MIN_PASSWORD = 10;
const lockedMessage = (minutes: number) =>
  `Too many wrong tries. Wait ${minutes} minute${minutes === 1 ? "" : "s"}, or use Forgot password.`;
const notReady = "Sign-in isn't connected yet. HBI is finishing setup.";

/** Sign in, then open the side picked on the role picker, if the account has it. */
export async function signIn(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: notReady };

  const role = formData.get("role");
  const login = String(formData.get("login") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!isAppRole(role)) return { error: "Pick who you're signing in as." };
  if (!login || !password) return { error: "Enter your email and password." };
  if (!login.includes("@")) {
    return {
      error: "Phone sign-in comes later. Please use your email for now.",
    };
  }

  const wait = await minutesToWait(login);
  if (wait > 0) return { error: lockedMessage(wait) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: login,
    password,
  });
  if (error) {
    // Count only wrong passwords, not Supabase being busy or down.
    if (error.status === 400) {
      await recordWrongPassword(login);
      const after = await minutesToWait(login);
      if (after > 0) return { error: lockedMessage(after) };
    }
    return { error: "That email and password don't match. Try again." };
  }
  await clearWrongPasswords(login);

  const user = await getCurrentUser();
  if (user && user.roles.length === 0) {
    // New sign-ups have no side until HBI approves them: say where they stand.
    const { data: status } = await createAdminClient().rpc(
      "application_status_for",
      { p_user: user.id },
    );
    if (status === "pending" || status === "declined") {
      await supabase.auth.signOut();
      return {
        error:
          status === "pending"
            ? "Your application is received. HBI will email you once you're approved."
            : "This application wasn't approved. Contact HBI if you have questions.",
      };
    }
  }
  if (!user || !canOpenSide(user.roles, role)) {
    await supabase.auth.signOut();
    const side = getSide(role)!;
    return {
      error: `This account isn't set up for the ${side.pickerLabel} side. Pick another or ask HBI.`,
    };
  }

  redirect(getSide(role)!.path);
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/sign-in");
}

/** Send a password reset link. Same answer whether or not the email has an account. */
export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: notReady };
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@"))
    return { error: "Enter the email on your account." };

  // On the live site APP_URL is set, so a faked request can't point the link elsewhere.
  const origin = await appOrigin();
  // Plain client with no saved browser code: the link then works in any
  // browser (Gmail's built-in one included). ResetLinkCatcher finishes sign-in.
  const supabase = createSupabaseClient(supabaseUrl, supabasePublishableKey, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/sign-in`,
  });
  return {
    message:
      "If that email has an HBI Hub account, a reset link is on its way.",
  };
}

/** Set a new password after an invite link or a reset link. */
export async function setPassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: notReady };
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD) {
    return { error: `Use at least ${MIN_PASSWORD} characters.` };
  }
  if (password !== confirm) return { error: "The two passwords don't match." };

  const user = await getCurrentUser();
  if (!user) return { error: "This link has expired. Ask HBI for a new one." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "That password didn't work. Try a longer one." };

  // Mark any open invite for this person as accepted.
  await createAdminClient()
    .from("invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("accepted_at", null);

  // A new tenant goes on to the startup checklist (spec 3.8 item 3).
  if (user.roles.includes("tenant")) {
    await supabase.rpc("tenant_signed_up");
    redirect("/tenant/setup");
  }
  redirect(homePathFor(user.roles) ?? "/sign-in");
}
