import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardSide } from "@/components/SideGuard";
import { NotForYourRole } from "@/components/team/StaffOnly";
import { AccessPeople, type AccessPerson } from "@/components/team/AccessPeople";
import { departments } from "@/config/departments";
import { teamRoleLabels, type TeamRole } from "@/config/sides";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Access />
    </Suspense>
  );
}

type Member = { user_id: string; full_name: string; email: string; team_role: TeamRole };

/** Team access (Full Access only): who is in which department, and at what level. */
async function Access() {
  const g = await guardSide("team");
  if (!g.user) return g.blocked;
  const { user } = g;
  if (!user.fullAccess) return <NotForYourRole user={user} />;

  const db = await createClient();
  const [team, memberships, units] = await Promise.all([
    db.rpc("team_list"),
    db
      .from("department_members")
      .select("user_id, department_id, level")
      .eq("active", true),
    db.from("department_units").select("id, name, department_id"),
  ]);
  const has = new Map<string, Record<string, "member" | "lead">>();
  for (const m of memberships.data ?? []) {
    const row = has.get(m.user_id as string) ?? {};
    row[m.department_id as string] = m.level as "member" | "lead";
    has.set(m.user_id as string, row);
  }
  const people: AccessPerson[] = ((team.data ?? []) as Member[]).map((m) => ({
    userId: m.user_id,
    name: m.full_name,
    email: m.email,
    roleLabel: teamRoleLabels[m.team_role],
    isMe: m.user_id === user.id,
    has: has.get(m.user_id) ?? {},
  }));
  const depts = departments.map((d) => {
    const u = (units.data ?? []).find((x) => x.department_id === d.id);
    return {
      id: d.id,
      name: d.label,
      unit: u ? { id: u.id as string, name: u.name as string } : undefined,
    };
  });

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center gap-2">
        <h2 className="text-xl font-extrabold">Team access</h2>
        <span className="ml-auto whitespace-nowrap rounded-full border border-accent px-2.5 py-0.5 text-[10px] font-extrabold text-accent">
          FULL ACCESS ONLY
        </span>
      </div>
      <span className="text-[13px] text-text-2">
        Choose each person&apos;s departments. Admin and Full Access always see
        everything.
      </span>
      <AccessPeople people={people} departments={depts} />
    </div>
  );
}
