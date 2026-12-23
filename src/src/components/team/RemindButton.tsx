"use client";

import { useState, useTransition } from "react";
import { remindOwner, type ActionState } from "@/app/team/actions";

export function RemindButton({ jobId }: { jobId: string }) {
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  if (state.done)
    return (
      <span className="text-xs font-bold text-good-text">
        Reminder recorded
      </span>
    );
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => start(async () => setState(await remindOwner(jobId)))}
        className="h-9 whitespace-nowrap rounded-full bg-accent px-3.5 text-xs font-extrabold text-bg disabled:opacity-60"
      >
        {busy ? "Saving…" : "Remind owner"}
      </button>
      {state.error && (
        <span className="text-[11px] font-semibold text-warn">
          {state.error}
        </span>
      )}
    </span>
  );
}
