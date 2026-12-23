"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { appOrigin, inviteLink } from "@/lib/invite-links";

/**
 * Add a resident and make their invite link (spec 3.6, 3.8). The database
 * checks the person asking is Admin, Operations or Leasing; only then does
 * the server use the secret key to make the account and the single-use link.
 * Email isn't connected yet, so the team copies the link and sends it.
 */
export type ResidentState = { error?: string; link?: string; name?: string };

const friendly = (message: string) =>
  message.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

export async function addResident(
  _prev: ResidentState,
  formData: FormData,
): Promise<ResidentState> {
  const unitId = String(formData.get("unit") ?? "");
  const fullName = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const rentDollars = Number(
    String(formData.get("rent") ?? "").replace(/[$,\s]/g, ""),
  );
  const dueDay = Number(formData.get("due") ?? 1);
  if (!unitId) return { error: "Pick the unit." };
  if (!Number.isFinite(rentDollars) || rentDollars <= 0)
    return { error: "Type the monthly rent in dollars." };

  // 1. The database checks who is asking and that the details make sense.
  const db = await createClient();
  const { data, error } = await db.rpc("add_resident", {
    p_unit: unitId,
    p_full_name: fullName,
    p_email: email,
    p_rent_cents: Math.round(rentDollars * 100),
    p_due_day: dueDay,
  });
  if (error) return { error: friendly(error.message) };
  const resident = data as { id: string };
  const me = (await db.auth.getUser()).data.user?.id ?? null;

  // 2. Make the account and the single-use invite link.
  const admin = createAdminClient();
  const gen = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { data: { full_name: fullName } },
  });
  if (gen.error || !gen.data.user) {
    await admin.from("residents").delete().eq("id", resident.id);
    const taken = /already|registered|exists/i.test(gen.error?.message ?? "");
    return {
      error: taken
        ? "That email already has an HBI Hub account. Use a different email, or ask Claude to add the tenant side to that account."
        : "The invite couldn't be made. Try again.",
    };
  }
  const userId = gen.data.user.id;
  const role = await admin
    .from("user_roles")
    .upsert({ user_id: userId, role: "tenant" });
  const inv = await admin
    .from("invites")
    .insert({ email, role: "tenant", invited_by: me, user_id: userId })
    .select("id")
    .single();
  if (role.error || inv.error)
    return {
      error: "The account was made but not finished. Ask Claude to check it.",
    };
  await admin
    .from("residents")
    .update({ user_id: userId, invite_id: inv.data.id })
    .eq("id", resident.id);
  await admin
    .from("audit_log")
    .insert({
      actor_id: me,
      action: "resident.invited",
      reason: "",
      details: { resident_id: resident.id },
    });

  revalidatePath("/team/residents");
  return {
    link: inviteLink(
      await appOrigin(),
      gen.data.properties.hashed_token,
      "invite",
    ),
    name: fullName,
  };
}

/** A fresh single-use link for someone who hasn't signed up yet (the old one may have expired). */
export async function newInviteLink(
  residentId: string,
): Promise<ResidentState> {
  const db = await createClient();
  // Read as the signed-in team member: the database only shows residents to resident staff.
  const { data: r } = await db
    .from("residents")
    .select("id, email, full_name, user_id, signed_up_at")
    .eq("id", residentId)
    .maybeSingle();
  if (!r) return { error: "Resident not found." };
  if (r.signed_up_at)
    return {
      error:
        "They already signed up. They can use Forgot password on the sign-in page.",
    };
  const { data: staff } = await db.rpc("is_resident_staff");
  if (!staff)
    return { error: "Only HBI Admin, Operations or Leasing can do this." };

  const admin = createAdminClient();
  const gen = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: r.email,
  });
  if (gen.error) return { error: "A new link couldn't be made. Try again." };
  const me = (await db.auth.getUser()).data.user?.id ?? null;
  await admin
    .from("audit_log")
    .insert({
      actor_id: me,
      action: "resident.invite_link",
      reason: "New invite link",
      details: { resident_id: r.id },
    });
  return {
    link: inviteLink(
      await appOrigin(),
      gen.data.properties.hashed_token,
      "magiclink",
    ),
    name: r.full_name,
  };
}
