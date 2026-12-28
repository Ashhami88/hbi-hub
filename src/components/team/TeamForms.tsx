"use client";

import { useActionState, useState, useTransition } from "react";
import {
  inviteTeamMember,
  newTeamInviteLink,
  setLicenseChecked,
  setProCheck,
  type TeamState,
} from "@/app/team/team/actions";
import { teamRoleCanSee, teamRoleLabels, type TeamRole } from "@/config/sides";
import { InviteLinkBox } from "./ResidentForms";

const input = "h-12 rounded-xl border border-border bg-bg px-3 text-[15px]";
type Pick = TeamRole | "agent";
const roleOrder: Pick[] = [
  "operations",
  "leasing",
  "bookkeeper",
  "support",
  "admin",
  "agent",
];
const pickLabel = (r: Pick) =>
  r === "agent" ? "Showing agent" : teamRoleLabels[r];
const agentSees = {
  can: ["Showing blocks: pick up and drop", "Their own leasing fees (SAMPLE)"],
  cannot: ["The Control center", "Residents, money and jobs"],
};

/** Add a team member (spec 3.6): name, email, role (with what it can and cannot see), Send invite. */
export function AddTeamMemberForm({
  departmentChoices = [],
}: {
  /** Only passed for Full Access: the departments to tick at invite time. */
  departmentChoices?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<TeamState, FormData>(
    inviteTeamMember,
    {},
  );
  const [role, setRole] = useState<Pick>("operations");
  const [alsoAgent, setAlsoAgent] = useState(false);
  const [open, setOpen] = useState(false);
  const sees = role === "agent" ? agentSees : teamRoleCanSee[role];
  const needsLicense = role === "agent" || (role === "leasing" && alsoAgent);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glow h-[50px] rounded-[14px] bg-text text-[15px] font-extrabold text-bg"
      >
        + Add a team member
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-extrabold">Add a team member</span>
      {state.link ? (
        <>
          <InviteLinkBox link={state.link} name={state.name} />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-11 rounded-xl border border-border bg-bg text-sm font-bold"
          >
            Done
          </button>
        </>
      ) : (
        <form action={action} className="flex flex-col gap-2.5">
          <label htmlFor="tm-name" className="text-[13px] font-bold">
            Full name
          </label>
          <input
            id="tm-name"
            name="name"
            autoComplete="off"
            className={input}
            placeholder="Use fake names until launch"
          />
          <label htmlFor="tm-email" className="text-[13px] font-bold">
            Email
          </label>
          <input
            id="tm-email"
            name="email"
            type="email"
            autoComplete="off"
            className={input}
            placeholder="name@example.com"
          />
          <span className="text-[13px] font-bold">Role</span>
          <input type="hidden" name="role" value={role} />
          <div
            role="radiogroup"
            aria-label="Role"
            className="grid grid-cols-2 gap-[5px] [&>*:last-child]:col-span-2"
          >
            {roleOrder.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={r === role}
                onClick={() => setRole(r)}
                className={`h-11 rounded-full border text-xs font-bold ${r === role ? "border-accent bg-text text-bg" : "border-border bg-bg text-text"}`}
              >
                {pickLabel(r)}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1 rounded-xl border border-border bg-bg p-3">
            <span className="text-[13px] font-extrabold">
              {pickLabel(role)}
            </span>
            <span className="text-[11px] font-bold tracking-[1px] text-good-text">
              CAN SEE
            </span>
            {sees.can.map((c) => (
              <span key={c} className="text-[13px]">
                + {c}
              </span>
            ))}
            {sees.cannot.length > 0 && (
              <span className="pt-1 text-[11px] font-bold tracking-[1px] text-warn">
                CANNOT SEE
              </span>
            )}
            {sees.cannot.map((c) => (
              <span key={c} className="text-[13px] text-text-2">
                − {c}
              </span>
            ))}
          </div>
          {role === "leasing" && (
            <label className="flex min-h-11 items-center gap-2.5 text-[13px] font-bold">
              <input
                type="checkbox"
                name="alsoAgent"
                checked={alsoAgent}
                onChange={(e) => setAlsoAgent(e.target.checked)}
                className="size-5 accent-[var(--color-accent)]"
              />
              Also a licensed showing agent
            </label>
          )}
          {role === "leasing" && !alsoAgent && (
            <span className="text-xs text-text-2">
              Leasing can schedule, answer and forward. Only licensed agents
              show homes.
            </span>
          )}
          {needsLicense && (
            <>
              <label htmlFor="tm-license" className="text-[13px] font-bold">
                Real estate license number
              </label>
              <input
                id="tm-license"
                name="license"
                autoComplete="off"
                maxLength={40}
                className={input}
                placeholder="Use a fake number until launch"
              />
              <span className="text-xs text-text-2">
                They can pick showing blocks once an Admin checks the license.
              </span>
            </>
          )}
          {departmentChoices.length > 0 && role !== "agent" && (
            <fieldset className="flex flex-col gap-0.5 rounded-xl border border-border bg-bg p-3">
              <legend className="px-1 text-[13px] font-bold">
                Departments (optional)
              </legend>
              {departmentChoices.map((d) => (
                <label
                  key={d.id}
                  className="flex min-h-11 items-center gap-2.5 text-[13px] font-semibold"
                >
                  <input
                    type="checkbox"
                    key={role}
                    name="dept"
                    value={d.id}
                    defaultChecked={role === "support" && d.id === "people_support"}
                    className="size-5 accent-[var(--color-accent)]"
                  />
                  {d.name}
                </label>
              ))}
              <span className="text-[11px] text-text-2">
                They join as Member. You can make them a Lead on Team access.
              </span>
            </fieldset>
          )}
          {role === "admin" && (
            <span className="text-xs font-semibold text-warn">
              Admins see everything, including money and the team. Give this
              only to people who run HBI.
            </span>
          )}
          {state.error && (
            <p role="alert" className="text-[13px] font-semibold text-warn">
              {state.error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
            >
              {pending ? "Making invite…" : "Send invite"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setOpen(false)}
              className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function TeamNewLinkButton({ userId }: { userId: string }) {
  const [state, setState] = useState<TeamState>({});
  const [busy, start] = useTransition();
  if (state.link) return <InviteLinkBox link={state.link} name={state.name} />;
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => setState(await newTeamInviteLink(userId)))
        }
        className="h-10 self-start rounded-full border border-border bg-bg px-4 text-xs font-bold disabled:opacity-60"
      >
        {busy ? "Making link…" : "Resend invite"}
      </button>
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}

/** Admin: mark a showing agent's license checked. Asks first, because it lets them take showings. */
export function LicenseCheckButton({
  userId,
  checked,
}: {
  userId: string;
  checked: boolean;
}) {
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const go = (value: boolean) =>
    start(async () => {
      const r = await setLicenseChecked(userId, value);
      setError(r.error ?? "");
      setAsk(false);
    });
  if (checked)
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => go(false)}
        className="self-start text-xs font-semibold text-text-2 underline disabled:opacity-60"
      >
        {busy ? "Saving…" : "Undo license check"}
      </button>
    );
  return (
    <div className="flex flex-col gap-1.5">
      {ask ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-bg p-3">
          <span className="text-[13px] font-bold">
            Did you check this license is active with the Maryland Real Estate
            Commission?
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => go(true)}
              className="h-10 rounded-xl bg-text text-xs font-extrabold text-bg disabled:opacity-60"
            >
              {busy ? "Saving…" : "Yes, it's checked"}
            </button>
            <button
              type="button"
              onClick={() => setAsk(false)}
              className="h-10 rounded-xl border border-border bg-surface text-xs font-bold"
            >
              Not yet
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsk(true)}
          className="h-10 self-start rounded-full bg-text px-4 text-xs font-extrabold text-bg"
        >
          Mark license checked
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}

const proChecks = [
  ["license", "License checked"],
  ["insured", "Insured"],
  ["background", "Background checked"],
] as const;

/** Admin: the three pro checks shown on the HBI Network. Tap to turn one on or off. */
export function ProCheckToggles({
  userId,
  on,
}: {
  userId: string;
  on: Record<"license" | "insured" | "background", boolean>;
}) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        {proChecks.map(([key, label]) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            aria-pressed={on[key]}
            onClick={() =>
              start(async () => {
                const r = await setProCheck(userId, key, !on[key]);
                setError(r.error ?? "");
              })
            }
            className={`h-10 rounded-full border px-3 text-xs font-bold disabled:opacity-60 ${on[key] ? "border-good bg-bg text-good-text" : "border-border bg-bg text-text-2"}`}
          >
            {on[key] ? "✓ " : "+ "}
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
