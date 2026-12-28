import { guardSide } from "@/components/SideGuard";
import { teamRoleCanSee, teamRoleLabels, teamTabsByRole } from "@/config/sides";
import { tabsFor } from "@/config/departments";
import type { CurrentUser } from "@/lib/auth";

/** Tabs this person may open: their role's tabs plus their departments' tabs. */
export function teamTabsForUser(user: CurrentUser): string[] {
  return tabsFor({
    roleTabs: user.teamRole ? teamTabsByRole[user.teamRole] : [],
    departmentIds: user.departmentIds,
    fullAccess: user.fullAccess,
  });
}

/** Jobs and disputes are for Admin and Operations (spec 2.2). */
export function canWorkJobs(user: CurrentUser) {
  return (
    user.teamRole === "admin" ||
    user.teamRole === "operations" ||
    user.fullAccess ||
    user.departmentIds.includes("property_operations")
  );
}

/** Residents and invites are for Admin, Operations and Leasing (spec 2.2). */
export function canManageResidents(user: CurrentUser) {
  return (
    user.teamRole === "admin" ||
    user.teamRole === "operations" ||
    user.teamRole === "leasing" ||
    user.fullAccess ||
    user.departmentIds.includes("resident_services")
  );
}

export function canOpenTeamTab(user: CurrentUser, tab: string) {
  return !!user.teamRole && teamTabsForUser(user).includes(tab);
}

/**
 * The check every Control center screen runs first: signed in, on the team,
 * and this role may open this tab. Otherwise a plain "not for your role" card.
 */
export async function guardTeamTab(tab: string) {
  const g = await guardSide("team");
  if (!g.user) return g;
  if (!canOpenTeamTab(g.user, tab))
    return { user: undefined, blocked: <NotForYourRole user={g.user} /> };
  return g;
}

export function NotForYourRole({ user }: { user: CurrentUser }) {
  const role = user.teamRole;
  return (
    <div className="mt-2 flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-bold">
        This screen isn&apos;t part of your role
      </span>
      <span className="text-[13px] text-text-2">
        You&apos;re signed in as{" "}
        {role ? teamRoleLabels[role] : "a team member without a role"}.
        {role && teamRoleCanSee[role].can.length > 0 && (
          <>
            {" "}
            You can see: {teamRoleCanSee[role].can.join(", ").toLowerCase()}.
          </>
        )}
      </span>
      {!role && (
        <span className="text-[13px] text-text-2">
          Ask an HBI Admin to give you a role.
        </span>
      )}
    </div>
  );
}
