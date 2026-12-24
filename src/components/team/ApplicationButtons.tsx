"use client";

import { useState, useTransition } from "react";
import { decideApplication } from "@/app/team/applications/actions";

/** Approve and Decline for one application. */
export function ApplicationButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const decide = (approve: boolean) =>
    start(async () => {
      const r = await decideApplication(id, approve);
      setError(r.error);
    });
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => decide(true)}
          className="h-11 flex-1 rounded-xl bg-text text-sm font-extrabold text-bg disabled:opacity-60"
        >
          Approve
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => decide(false)}
          className="h-11 flex-1 rounded-xl border border-border text-sm font-bold disabled:opacity-60"
        >
          Decline
        </button>
      </div>
      {error && (
        <span role="alert" className="text-xs font-semibold text-warn">
          {error}
        </span>
      )}
    </div>
  );
}
