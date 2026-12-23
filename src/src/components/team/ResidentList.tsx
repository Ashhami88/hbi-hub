"use client";

import { useState } from "react";
import {
  checklistSteps,
  needsHelp,
  ordinal,
  statusOf,
  type ResidentRow,
  type ResidentStatus,
} from "@/config/residents";
import { shortDate } from "@/config/tenant";
import { formatCents } from "@/lib/money";
import { NewLinkButton } from "./ResidentForms";

type Filter = "all" | ResidentStatus | "help";
const statusLook: Record<ResidentStatus, { label: string; cls: string }> = {
  invited: { label: "Invited", cls: "text-warn" },
  signed_up: { label: "Signed up", cls: "text-accent" },
  setup_done: { label: "Setup done", cls: "text-good-text" },
};

/** The full Residents list (spec 3.6, 3.8): filters, grouped by building, checklist progress, who needs help. */
export function ResidentList({
  rows,
  nowIso,
}: {
  rows: ResidentRow[];
  nowIso: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [building, setBuilding] = useState("");
  const now = new Date(nowIso);
  const buildings = [...new Set(rows.map((r) => r.building))].sort();
  const inBuilding = rows.filter((r) => !building || r.building === building);
  const count = (f: Filter) =>
    inBuilding.filter((r) =>
      f === "all" ? true : f === "help" ? needsHelp(r, now) : statusOf(r) === f,
    ).length;
  const shown = inBuilding.filter((r) =>
    filter === "all"
      ? true
      : filter === "help"
        ? needsHelp(r, now)
        : statusOf(r) === filter,
  );
  const groups = [...new Set(shown.map((r) => r.building))]
    .sort()
    .map((b) => ({ b, list: shown.filter((r) => r.building === b) }));
  const tiles: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "help", label: "Needs help" },
    { id: "invited", label: "Invited" },
    { id: "signed_up", label: "Signed up" },
    { id: "setup_done", label: "Setup done" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Show"
        className="grid grid-cols-3 gap-[5px] lg:grid-cols-5"
      >
        {tiles.map((t) => {
          const on = t.id === filter;
          const n = count(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setFilter(t.id)}
              className={`flex h-14 flex-col items-center justify-center rounded-xl border text-xs font-bold ${
                on
                  ? "border-accent bg-text text-bg"
                  : "border-border bg-surface text-text"
              }`}
            >
              <span
                className={`text-lg font-extrabold ${!on && t.id === "help" && n > 0 ? "text-warn" : ""}`}
              >
                {n}
              </span>
              {t.label}
            </button>
          );
        })}
      </div>
      {buildings.length > 1 && (
        <select
          aria-label="Building"
          value={building}
          onChange={(e) => setBuilding(e.target.value)}
          className="h-12 rounded-xl border border-border bg-surface px-3 text-[15px]"
        >
          <option value="">All buildings</option>
          {buildings.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      )}

      {shown.length === 0 && (
        <span className="text-[13px] text-text-2">No residents here.</span>
      )}
      {groups.map(({ b, list }) => (
        <div key={b} className="flex flex-col gap-2">
          <span className="pt-1 text-[13px] font-bold">
            {b} · {list.length}
          </span>
          <div className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:items-start">
            {list.map((r) => {
              const s = statusOf(r);
              const help = needsHelp(r, now);
              const steps = checklistSteps(r);
              const done = steps.filter((x) => x.done).length;
              return (
                <div
                  key={r.id}
                  className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <span className="text-[15px] font-bold">{r.full_name}</span>
                    <span
                      className={`shrink-0 text-xs font-bold ${statusLook[s].cls}`}
                    >
                      {statusLook[s].label}
                    </span>
                  </div>
                  <span className="text-xs text-text-2">
                    {r.unit} · {formatCents(r.monthly_rent_cents)} due on the{" "}
                    {r.due_day}
                    {ordinal(r.due_day)}
                  </span>
                  <span className="text-xs text-text-3">{r.email}</span>
                  {s === "invited" && (
                    <span className="text-xs text-text-2">
                      Invited {shortDate(r.created_at)} · not opened yet
                    </span>
                  )}
                  {s === "signed_up" && (
                    <span className="text-xs text-text-2">
                      Signed up {shortDate(r.signed_up_at!)} · checklist {done}{" "}
                      of 3:{" "}
                      {steps
                        .filter((x) => !x.done)
                        .map((x) => x.label.toLowerCase())
                        .join(", ")}{" "}
                      left
                    </span>
                  )}
                  {s === "setup_done" && (
                    <span className="text-xs text-text-2">
                      Setup done {shortDate(r.setup_done_at!)}
                    </span>
                  )}
                  {help && (
                    <span className="text-xs font-bold text-warn">
                      Needs help: stuck for more than 3 days.{" "}
                      {s === "invited"
                        ? "Send a new link and give them a call."
                        : "Give them a call."}
                    </span>
                  )}
                  {s === "invited" && <NewLinkButton residentId={r.id} />}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
