"use server";

import { revalidatePath } from "next/cache";
import { departments } from "@/config/departments";
import type { TeamRole } from "@/config/sides";
import { appOrigin, inviteLink } from "@/lib/invite-links";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Team tab (spec 3.6): an Admin adds a person with a role and gets a
 * single-use invite link. The database is asked first whether the person
 * asking is an Admin; only then does the server use the secret key.
 */
export type TeamState = { error?: string; link?: string; name?: string };
const deptIds: string[] = departments.map((d) => d.id);
const roles: TeamRole[] = ["admin", "operations", "leasing", "bookkeeper", "support"];

async function adminCheck() {
  const db = await createClient();
  const [{ data: role }, { data: me }] = await Promise.all([
    db.rpc("my_team_role"),
    db.auth.getUser(),
  ]);
  return role === "admin" && me.user ? me.user.id : null;
}

export async function inviteTeamMember(
  _prev: TeamState,
  formData: FormData,
): Promise<TeamState> {
  const me = await adminCheck();
  if (!me) return { error: "Only HBI Admins can add team members." };
  const fullName = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const picked = String(formData.get("role") ?? "");
  // "agent" = a licensed showing agent only (not on the team). Leasing can also be an agent.
  const agentOnly = picked === "agent";
  const role = (agentOnly ? null : picked) as TeamRole | null;
  const isAgent =
    agentOnly || (role === "leasing" && formData.get("alsoAgent") === "on");
  const license = String(formData.get("license") ?? "")
    .trim()
    .slice(0, 40);
  if (!fullName) return { error: "Type their full name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return { error: "Type a real email address." };
  if (!agentOnly && !roles.includes(role as TeamRole))
    return { error: "Pick a role." };
  if (isAgent && !license)
    return { error: "Type their real estate license number." };

  const admin = createAdminClient();
  const gen = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { data: { full_name: fullName } },
  });
  if (gen.error || !gen.data.user) {
    const taken = /already|registered|exists/i.test(gen.error?.message ?? "");
    return {
      error: taken
        ? "That email already has an HBI Hub account. Use their work email, or ask Claude to add the team side to it."
        : "The invite couldn't be made. Try again.",
    };
  }
  const userId = gen.data.user.id;
  const steps = await Promise.all([
    admin.from("profiles").update({ full_name: fullName }).eq("id", userId),
    ...(role
      ? [
          admin.from("user_roles").upsert({ user_id: userId, role: "team" }),
          admin
            .from("team_members")
            .upsert({ user_id: userId, team_role: role }),
        ]
      : []),
    // The license starts unchecked: the agent can't pick blocks until an Admin checks it.
    ...(isAgent
      ? [
          admin.from("user_roles").upsert({ user_id: userId, role: "agent" }),
          admin
            .from("agent_profiles")
            .upsert({ user_id: userId, license_number: license }),
        ]
      : []),
    admin.from("invites").insert({
      email,
      role: role ? "team" : "agent",
      team_role: role,
      invited_by: me,
      user_id: userId,
    }),
  ]);
  if (steps.some((r) => r.error))
    return {
      error: "The account was made but not finished. Ask Claude to check it.",
    };
  await admin.from("audit_log").insert({
    actor_id: me,
    action: role ? "team.invited" : "agent.invited",
    reason: "",
    details: { user_id: userId, team_role: role, agent: isAgent },
  });

  // Full Access can also pick departments at invite time. The database action
  // runs as the person asking, so it checks Full Access itself and logs it.
  const chosenDepts = role
    ? formData.getAll("dept").map(String).filter((d) => deptIds.includes(d))
    : [];
  // A Support person with no department can open nothing but Today, so Support always joins People & Support.
  if (role === "support" && !chosenDepts.includes("people_support")) chosenDepts.push("people_support");
  if (chosenDepts.length > 0) {
    const asMe = await createClient();
    const results = await Promise.all(
      chosenDepts.map((d) =>
        asMe.rpc("set_department_member", {
          p_user: userId,
          p_department: d,
          p_level: "member",
          p_unit: null,
        }),
      ),
    );
    if (results.some((r) => r.error))
      return {
        error:
          "The account was made, but the departments were not all set. Open Team access to finish.",
      };
  }

  revalidatePath("/team/team");
  revalidatePath("/team/access");
  return {
    link: inviteLink(
      await appOrigin(),
      gen.data.properties.hashed_token,
      "invite",
    ),
    name: fullName,
  };
}

/** A fresh single-use link for a team member who hasn't signed in yet. */
export async function newTeamInviteLink(userId: string): Promise<TeamState> {
  const me = await adminCheck();
  if (!me) return { error: "Only HBI Admins can do this." };
  const db = await createClient();
  const [team, agents] = await Promise.all([
    db.rpc("team_list"),
    db.rpc("agents_list"),
  ]);
  const person = (
    [...(team.data ?? []), ...(agents.data ?? [])] as {
      user_id: string;
      email: string;
      full_name: string;
      status: string;
    }[]
  ).find((p) => p.user_id === userId);
  if (!person) return { error: "Team member not found." };
  if (person.status === "Active")
    return {
      error:
        "They already signed in. They can use Forgot password on the sign-in page.",
    };
  const gen = await createAdminClient().auth.admin.generateLink({
    type: "magiclink",
    email: person.email,
  });
  if (gen.error) return { error: "A new link couldn't be made. Try again." };
  await createAdminClient()
    .from("audit_log")
    .insert({
      actor_id: me,
      action: "team.invite_link",
      reason: "New invite link",
      details: { user_id: userId },
    });
  return {
    link: inviteLink(
      await appOrigin(),
      gen.data.properties.hashed_token,
      "magiclink",
    ),
    name: person.full_name,
  };
}

/** Admin: mark a showing agent's license checked (after checking it by hand), or undo that. */
export async function setLicenseChecked(
  userId: string,
  checked: boolean,
): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("set_agent_license_checked", {
    p_agent: userId,
    p_checked: checked,
  });
  if (error) return { error: error.message.replace(/\.$/, "") + "." };
  revalidatePath("/team/team");
  return {};
}

/** Admin: turn a pro's License, Insured or Background check on or off (checked by hand in version 1). */
export async function setProCheck(
  userId: string,
  check: "license" | "insured" | "background",
  on: boolean,
): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("set_pro_check", {
    p_pro: userId,
    p_check: check,
    p_on: on,
  });
  if (error) return { error: error.message.replace(/\.$/, "") + "." };
  revalidatePath("/team/team");
  return {};
}
