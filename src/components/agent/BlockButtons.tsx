"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { dropBlock, pickBlock } from "@/app/agent/actions";

const small =
  "h-11 rounded-full px-5 text-[13px] font-extrabold disabled:opacity-60";

export function PickButton({
  id,
  full,
  disabled,
}: {
  id: string;
  full: boolean;
  disabled?: boolean;
}) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  if (full) return <span className="text-xs font-bold text-text-3">Full</span>;
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy || disabled}
        onClick={() =>
          start(async () => {
            const r = await pickBlock(id);
            setError(r.error ?? "");
          })
        }
        aria-label="Pick up this block"
        className="glow grid size-11 place-items-center rounded-xl border-2 border-accent text-accent disabled:opacity-50"
      >
        {busy ? <span className="text-[11px] font-extrabold">…</span> : <Plus aria-hidden size={24} strokeWidth={2.5} />}
      </button>
      {error && (
        <span
          role="alert"
          className="max-w-48 text-right text-xs font-semibold text-warn"
        >
          {error}
        </span>
      )}
    </div>
  );
}

/** Drop: free more than 24 hours ahead. Inside 24 hours it asks first, because it lowers standing. */
export function DropButton({
  id,
  late,
  cancelled,
}: {
  id: string;
  late: boolean;
  cancelled?: boolean;
}) {
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const go = () =>
    start(async () => {
      const r = await dropBlock(id);
      setError(r.error ?? "");
      setAsk(false);
    });
  if (ask)
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-warn p-3">
        <span className="text-[13px] font-bold">
          This block starts in less than 24 hours. Dropping it now lowers your
          standing. Drop it anyway?
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={go}
            className="h-11 rounded-xl bg-text text-[13px] font-extrabold text-bg disabled:opacity-60"
          >
            {busy ? "Dropping…" : "Yes, drop it"}
          </button>
          <button
            type="button"
            onClick={() => setAsk(false)}
            className="h-11 rounded-xl border border-border bg-bg text-[13px] font-bold"
          >
            Keep it
          </button>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => (late ? setAsk(true) : go())}
        className={`${small} border border-border bg-bg`}
      >
        {busy
          ? "Dropping…"
          : cancelled
            ? "Remove from my list"
            : late
              ? "Drop (lowers standing)"
              : "Drop (free)"}
      </button>
      {error && (
        <span role="alert" className="text-xs font-semibold text-warn">
          {error}
        </span>
      )}
    </div>
  );
}
