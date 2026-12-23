"use client";

import { useEffect, useState, useTransition } from "react";
import {
  acknowledgeNotice,
  markSeen,
  setNoticesEmail,
} from "@/app/tenant/actions";

/** Tells HBI these updates were opened (for "seen by 3 of 4"). Runs once, invisible. */
export function MarkSeen({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  useEffect(() => {
    if (key) void markSeen(key.split(","));
  }, [key]);
  return null;
}

/** "Got it" on a notice. */
export function GotItButton({
  updateId,
  done,
}: {
  updateId: string;
  done: boolean;
}) {
  const [ok, setOk] = useState(done);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  if (ok)
    return (
      <span className="text-[13px] font-bold text-good-text">
        You confirmed you saw this
      </span>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await acknowledgeNotice(updateId);
            if (r.error) setError(r.error);
            else setOk(true);
          })
        }
        className="h-11 self-start rounded-xl bg-text px-5 text-sm font-extrabold text-bg disabled:opacity-60"
      >
        {busy ? "Saving…" : "Got it"}
      </button>
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {error}
        </p>
      )}
    </div>
  );
}

/** Optional email copies of official notices. Email itself starts once HBI connects an email service. */
export function NoticesEmailToggle({ on }: { on: boolean }) {
  const [value, setValue] = useState(on);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      disabled={busy}
      onClick={() =>
        start(async () => {
          const r = await setNoticesEmail(!value);
          if (r.error) setError(r.error);
          else setValue(!value);
        })
      }
      className="flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 text-left"
    >
      <span className="flex flex-col gap-[3px]">
        <span className="text-sm font-bold">
          Also email me official notices
        </span>
        <span className="text-xs leading-[1.45] text-text-2">
          Optional. You can turn this off. Notices always show here in the app.
          {error && (
            <span className="block font-semibold text-warn">{error}</span>
          )}
        </span>
      </span>
      <span
        className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${value ? "border-good text-good-text" : "border-border text-text-2"}`}
      >
        {busy ? "…" : value ? "On" : "Off"}
      </span>
    </button>
  );
}
