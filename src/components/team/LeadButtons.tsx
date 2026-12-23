"use client";

import { useState, useTransition } from "react";
import {
  claimLead,
  closeLead,
  markShowingBooked,
  type LeadState,
} from "@/app/team/leads/actions";

const pill =
  "h-9 whitespace-nowrap rounded-full px-3.5 text-xs font-extrabold disabled:opacity-60";

/** Claim, then mark how the call went. Only the person who claimed can close it. */
export function LeadButtons({
  id,
  stage,
  mine,
}: {
  id: string;
  stage: string;
  mine: boolean;
}) {
  const [state, setState] = useState<LeadState>({});
  const [busy, start] = useTransition();
  const act = (fn: () => Promise<LeadState>) =>
    start(async () => setState(await fn()));

  const open = stage === "nurturing" || stage === "needs_person";
  if (!open && !(stage === "claimed" && mine)) return null;

  return (
    <div className="flex flex-col gap-1.5 pt-1">
      <div className="flex flex-wrap gap-2">
        {open && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act(() => claimLead(id))}
            className={`${pill} bg-accent text-bg`}
          >
            {busy ? "Saving…" : "Claim"}
          </button>
        )}
        {(open || mine) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act(() => markShowingBooked(id))}
            className={`${pill} border border-border bg-bg`}
          >
            Showing booked
          </button>
        )}
        {stage === "claimed" &&
          mine &&
          (
            [
              ["no_answer", "No answer"],
              ["not_a_fit", "Not a fit"],
              ["closed", "Close"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={busy}
              onClick={() => act(() => closeLead(id, value))}
              className={`${pill} border border-border bg-bg`}
            >
              {label}
            </button>
          ))}
      </div>
      {state.error && (
        <span className="text-[11px] font-semibold text-warn">
          {state.error}
        </span>
      )}
    </div>
  );
}
