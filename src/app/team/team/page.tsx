import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import {
  AddTeamMemberForm,
  LicenseCheckButton,
  ProCheckToggles,
  TeamNewLinkButton,
} from "@/components/team/TeamForms";
import { departments } from "@/config/departments";
import { teamRoleLabels, type TeamRole } from "@/config/sides";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Team />
    </Suspense>
  );
}

type Member = {
  user_id: string;
  full_name: string;
  email: string;
  team_role: TeamRole;
  status: "Active" | "Invited";
  added_at: string;
};

type Agent = {
  user_id: string;
  full_name: string;
  email: string;
  license_number: string;
  license_checked_at: string | null;
  team_role: TeamRole | null;
  status: "Active" | "Invited";
  added_at: string;
};

type Pro = {
  user_id: string;
  full_name: string;
  email: string;
  trades: string[];
  area: string;
  license_checked_at: string | null;
  insured_checked_at: string | null;
  background_checked_at: string | null;
  jobs_done: number;
};

/** Team (spec 3.6), Admin only: add a person with a role, and the team list. */
async function Team() {
  const { user, blocked } = await guardTeamTab("team");
  if (!user) return blocked;
  const db = await createClient();
  const [{ data }, agentRows, proRows] = await Promise.all([
    db.rpc("team_list"),
    db.rpc("agents_list"),
    db.rpc("pros_list"),
  ]);
  const pros = (proRows.data ?? []) as Pro[];
  const members = (data ?? []) as Member[];
  const agents = (agentRows.data ?? []) as Agent[];
  const showsToo = new Set(agents.map((a) => a.user_id));

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Team</h2>
        <span className="text-[13px] text-text-2">
          HBI staff, showing agents and pros. Each role sees only its part.
        </span>
      </div>
      {user.fullAccess && (
        <Link
          href="/team/access"
          className="flex min-h-12 items-center justify-between rounded-2xl border border-accent px-4 text-sm font-extrabold text-accent"
        >
          Team access: departments
          <span aria-hidden>›</span>
        </Link>
      )}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col lg:sticky lg:top-6">
          <AddTeamMemberForm
            departmentChoices={
              user.fullAccess
                ? departments.map((d) => ({ id: d.id, name: d.label }))
                : []
            }
          />
        </div>
        <div className="flex flex-col gap-3">
          <span className="pt-2 text-[13px] font-bold lg:pt-0">
            Your team · {members.length}
          </span>
          {members.map((m) => (
            <div
              key={m.user_id}
              className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className="text-[15px] font-bold">
                  {m.full_name || m.email}
                  {m.user_id === user.id && (
                    <span className="font-semibold text-text-2"> (you)</span>
                  )}
                </span>
                <span
                  className={`shrink-0 text-xs font-bold ${m.status === "Active" ? "text-good-text" : "text-warn"}`}
                >
                  {m.status}
                </span>
              </div>
              <span className="text-xs text-text-2">
                {teamRoleLabels[m.team_role]}
                {showsToo.has(m.user_id) ? " + Showing agent" : ""} · added{" "}
                {shortDate(m.added_at)}
              </span>
              <span className="text-xs text-text-3">{m.email}</span>
              {m.status === "Invited" && (
                <TeamNewLinkButton userId={m.user_id} />
              )}
            </div>
          ))}
          <span className="pt-3 text-[13px] font-bold">
            Showing agents · {agents.length}
          </span>
          <span className="-mt-1 text-xs text-text-2">
            Licensed agents working under HBI&apos;s broker. They can pick
            showing blocks once you check the license.
          </span>
          {agents.map((a) => (
            <div
              key={a.user_id}
              className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className="text-[15px] font-bold">
                  {a.full_name || a.email}
                </span>
                <span
                  className={`shrink-0 text-xs font-bold ${a.status === "Active" ? "text-good-text" : "text-warn"}`}
                >
                  {a.status}
                </span>
              </div>
              <span className="text-xs text-text-2">
                Showing agent
                {a.team_role ? ` + ${teamRoleLabels[a.team_role]}` : ""} ·
                License {a.license_number || "not added"}
              </span>
              <span
                className={`text-xs font-bold ${a.license_checked_at ? "text-good-text" : "text-warn"}`}
              >
                {a.license_checked_at
                  ? `License checked ${shortDate(a.license_checked_at)}`
                  : "License not checked yet"}
              </span>
              <span className="text-xs text-text-3">{a.email}</span>
              <LicenseCheckButton
                userId={a.user_id}
                checked={!!a.license_checked_at}
              />
              {a.status === "Invited" && !a.team_role && (
                <TeamNewLinkButton userId={a.user_id} />
              )}
            </div>
          ))}
          <span className="pt-3 text-[13px] font-bold">
            Pros · {pros.length}
          </span>
          <span className="-mt-1 text-xs text-text-2">
            Check each pro by hand, then turn the check on. Owners see these on
            the HBI Network.
          </span>
          {pros.map((p) => (
            <div
              key={p.user_id}
              className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className="text-[15px] font-bold">
                  {p.full_name || p.email}
                </span>
                <span className="shrink-0 text-xs font-bold text-text-2">
                  {p.jobs_done} HBI {p.jobs_done === 1 ? "job" : "jobs"}
                </span>
              </div>
              <span className="text-xs text-text-2">
                {p.trades.length ? p.trades.join(", ") : "No trades yet"}
                {p.area ? ` · ${p.area}` : ""}
              </span>
              <span className="text-xs text-text-3">{p.email}</span>
              <ProCheckToggles
                userId={p.user_id}
                on={{
                  license: !!p.license_checked_at,
                  insured: !!p.insured_checked_at,
                  background: !!p.background_checked_at,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
