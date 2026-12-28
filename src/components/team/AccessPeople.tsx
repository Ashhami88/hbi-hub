"use client";

import { useState, useTransition } from "react";
import { setDepartment } from "@/app/team/access/actions";

export type AccessDept = { id: string; name: string; unit?: { id: string; name: string } };
export type AccessPerson = {
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  isMe: boolean;
  /** department id -> level, for active memberships only */
  has: Record<string, "member" | "lead">;
};

const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/** The Team access list: tap a person, switch their departments on or off, set Member or Lead. */
export function AccessPeople({
  people,
  departments,
}: {
  people: AccessPerson[];
  departments: AccessDept[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState<string>();
  const nameOf = (id: string) => departments.find((d) => d.id === id)?.name ?? id;

  const change = (
    p: AccessPerson,
    dept: string,
    on: boolean,
    level: "member" | "lead",
    unit: string | null,
  ) =>
    start(async () => {
      const r = await setDepartment(p.userId, dept, on, level, unit);
      setError(r.error);
    });

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-xs font-semibold text-warn">
          {error}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        {people.map((p, i) => {
          const mine = Object.entries(p.has);
          const isOpen = open === p.userId;
          return (
            <div key={p.userId} className={i > 0 ? "border-t border-border" : ""}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : p.userId)}
                className="flex w-full items-start gap-2.5 p-3.5 text-left"
              >
                <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-accent text-xs font-extrabold text-accent">
                  {initials(p.name || p.email)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="text-sm font-bold">
                    {p.name || p.email}
                    {p.isMe && <span className="font-semibold text-text-2"> (you)</span>}
                  </span>
                  <span className="text-xs text-text-2">{p.roleLabel}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {mine.length === 0 && (
                      <span className="text-[11px] text-text-3">No departments</span>
                    )}
                    {mine.map(([id, level]) => (
                      <span
                        key={id}
                        className="whitespace-nowrap rounded-full border border-border px-2 py-0.5 text-[10px] font-extrabold text-text-2"
                      >
                        {nameOf(id)} · {level === "lead" ? "Lead" : "Member"}
                      </span>
                    ))}
                  </span>
                </span>
              </button>
              {isOpen && (
                <div className="flex flex-col gap-1 border-t border-border bg-bg px-3.5 py-2.5">
                  {departments.map((d) => {
                    const level = p.has[d.id];
                    const on = !!level;
                    return (
                      <div key={d.id} className="flex min-h-11 items-center gap-2.5">
                        <span className="flex flex-1 flex-col">
                          <span className="text-[13px] font-semibold">{d.name}</span>
                          {d.unit && (
                            <span className="text-[11px] text-text-2">{d.unit.name}</span>
                          )}
                        </span>
                        {on && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              change(p, d.id, true, level === "lead" ? "member" : "lead", d.unit?.id ?? null)
                            }
                            className="h-8 rounded-full border border-border px-3 text-[11px] font-extrabold disabled:opacity-60"
                            aria-label={`Change ${d.name} level, now ${level}`}
                          >
                            {level === "lead" ? "Lead" : "Member"}
                          </button>
                        )}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          aria-label={`${d.name} for ${p.name || p.email}`}
                          disabled={busy}
                          onClick={() => change(p, d.id, !on, "member", d.unit?.id ?? null)}
                          className={`relative h-[26px] w-[44px] shrink-0 rounded-full disabled:opacity-60 ${on ? "bg-accent" : "bg-surface-2"}`}
                        >
                          <span
                            className={`absolute top-[4px] size-[18px] rounded-full bg-bg ${on ? "right-[4px]" : "left-[4px]"}`}
                          />
                        </button>
                      </div>
                    );
                  })}
                  <span className="pt-1 text-[11px] leading-relaxed text-text-2">
                    Turning one department off leaves the others. Every change is
                    written to the audit log.
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
