"use client";

import { useState, useTransition } from "react";
import { setAutoApproveReviews } from "@/app/owner/actions";

/**
 * Review settings card (Owner profile): auto-approve finished work after 48 hours.
 * ATTORNEY: "no response counts as approval" wording needs legal sign-off before launch.
 */
export function ReviewSettings({ initialOn, windowDays }: { initialOn: boolean; windowDays: number }) {
  const [on, setOn] = useState(initialOn);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const toggle = () => {
    const next = !on;
    setOn(next);
    setError("");
    start(async () => {
      const r = await setAutoApproveReviews(next);
      if (r.error) {
        setOn(!next);
        setError(r.error);
      }
    });
  };
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-bold">Review settings</span>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">Auto-approve finished work</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Auto-approve finished work after 48 hours"
          disabled={pending}
          onClick={toggle}
          className={`relative h-8 w-14 shrink-0 rounded-full border transition-colors disabled:opacity-60 ${on ? "border-accent bg-accent/30" : "border-border bg-bg"}`}
        >
          <span className={`absolute top-1 size-6 rounded-full bg-accent transition-all ${on ? "left-7" : "left-1"}`} />
        </button>
      </div>
      <span className="text-xs leading-snug text-text-2">
        {on
          ? "On: if you don't answer within 48 hours after the pro finishes, only that finished job is approved and the pro is paid."
          : "Off: nothing is approved for you. After 48 hours HBI follows up with you, and the pro's payment is held until you answer."}
      </span>
      <span className="text-xs leading-snug text-text-2">
        Silence never approves extra work or extra charges, and never takes away your right to report a problem. This applies to
        requests you send from now on.
      </span>
      <span className="text-xs text-text-3">
        Problem window: {windowDays} days after approval <span className="font-bold">(TEST value)</span>
      </span>
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
