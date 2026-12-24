"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type SignUpState = { error?: string };

const MIN_PASSWORD = 10;
const roles = ["owner", "pro", "agent"] as const;
type ApplyRole = (typeof roles)[number];

const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "").trim().slice(0, max);

/**
 * Owners, Pros and Agents sign up here. The account is made, but it gets no
 * side until an HBI Admin approves the application, so it can open nothing.
 * Tenants and HBI team never use this: they get accounts by invite only.
 */
export async function signUp(
  _prev: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  if (!isSupabaseConfigured)
    return { error: "Sign-up isn't connected yet. HBI is finishing setup." };

  // Hidden box only bots fill in. Pretend it worked.
  if (clean(formData.get("website"), 100)) redirect("/sign-up/thanks");

  const role = clean(formData.get("role"), 20) as ApplyRole;
  if (!roles.includes(role)) return { error: "Pick Owner, Pro or Agent." };

  const fullName = clean(formData.get("name"), 200);
  const email = clean(formData.get("email"), 320).toLowerCase();
  const phone = clean(formData.get("phone"), 40);
  const password = String(formData.get("password") ?? "");
  const trade = clean(formData.get("trade"), 200);
  const serviceArea = clean(formData.get("area"), 200);
  const license = clean(formData.get("license"), 40);
  const propertyNote = clean(formData.get("property"), 500);

  if (!fullName) return { error: "Type your full name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return { error: "Type a real email address." };
  if (!phone) return { error: "Type a phone number." };
  if (role === "pro" && !trade) return { error: "Type your trade." };
  if (role === "pro" && !serviceArea)
    return { error: "Type the area you work in." };
  if (role === "agent" && !license)
    return { error: "Type your real estate license number." };
  if (password.length < MIN_PASSWORD)
    return { error: `Use at least ${MIN_PASSWORD} characters for your password.` };
  if (password !== String(formData.get("confirm") ?? ""))
    return { error: "The two passwords don't match." };

  const admin = createAdminClient();
  const made = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // no side until HBI approves, so a typo'd email opens nothing
    user_metadata: { full_name: fullName },
  });
  if (made.error || !made.data.user) {
    const taken = /already|registered|exists/i.test(made.error?.message ?? "");
    return {
      error: taken
        ? "That email already has an account. Go back and sign in, or use Forgot password."
        : "We couldn't make your account. Please try again.",
    };
  }
  const userId = made.data.user.id;

  const saved = await admin.from("applications").insert({
    user_id: userId,
    role,
    full_name: fullName,
    email,
    phone,
    trade: role === "pro" ? trade : "",
    service_area: role === "pro" ? serviceArea : "",
    license_number: role === "agent" ? license : "",
    property_note: role === "owner" ? propertyNote : "",
  });
  if (saved.error) {
    await admin.auth.admin.deleteUser(userId); // no half-made accounts
    return { error: "We couldn't save your application. Please try again." };
  }

  redirect("/sign-up/thanks");
}
