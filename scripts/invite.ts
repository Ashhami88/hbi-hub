/**
 * Makes an invite link for a new tenant or HBI team member (spec 3.1: these
 * accounts are invite-only). The link is single-use and personal; the person
 * opens it, creates a password, and lands on their side.
 * In Phase 6 this moves into the Control center's Residents and Team tabs.
 *
 *   npm run invite -- <email> <role> [team role] ["Full name"]
 *   npm run invite -- new.tenant@example.com tenant "Sam Sample"
 *   npm run invite -- new.staff@example.com team operations "Riley Sample"
 */
import { adminClient, findUserIdByEmail, grantRole, type AppRole, type TeamRole } from "./lib.ts";

const roles: AppRole[] = ["pro", "owner", "tenant", "agent", "team"];
const teamRoles: TeamRole[] = ["admin", "operations", "leasing", "bookkeeper"];

async function main() {
  const [email, role, ...rest] = process.argv.slice(2);
  const teamRole = role === "team" ? (rest.shift() as TeamRole) : undefined;
  const fullName = rest.join(" ");

  if (!email?.includes("@") || !roles.includes(role as AppRole)) {
    console.error('Usage: npm run invite -- <email> <pro|owner|tenant|agent|team> [team role] ["Full name"]');
    process.exit(1);
  }
  if (role === "team" && !teamRoles.includes(teamRole!)) {
    console.error(`HBI team invites need a team role: ${teamRoles.join(", ")}`);
    process.exit(1);
  }

  const admin = adminClient();
  if (await findUserIdByEmail(admin, email)) {
    console.error(`${email} already has an account.`);
    process.exit(1);
  }

  const { data, error } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { data: { full_name: fullName } },
  });
  if (error) throw error;

  const userId = data.user.id;
  await grantRole(admin, userId, role as AppRole, teamRole);
  const inv = await admin
    .from("invites")
    .insert({ email, role, team_role: teamRole ?? null, user_id: userId });
  if (inv.error) throw inv.error;

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const link = `${appUrl}/auth/confirm?token_hash=${data.properties.hashed_token}&type=invite&next=/set-password`;
  console.log(`Invite for ${email} (${role}${teamRole ? `, ${teamRole}` : ""}). Single use:\n\n${link}\n`);
}

main().catch((e) => {
  console.error("Invite failed:", e.message ?? e);
  process.exit(1);
});
