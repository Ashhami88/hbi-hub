"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { rateProAction, type ActionState } from "@/app/owner/actions";

/** After Approve: a quick, skippable rating. It becomes a "Verified HBI job" review on the HBI Network. */
export function RateProCard({
  jobId,
  title,
  proName,
}: {
  jobId: string;
  title: string;
  proName: string | null;
}) {
  const [stars, setStars] = useState(0);
  const [again, setAgain] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const [hidden, setHidden] = useState(false);
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const who = proName ?? "the pro";
  if (hidden) return null;
  if (state.done)
    return (
      <div className="rounded-2xl border border-border bg-surface p-4">
        <p role="status" className="text-sm font-bold text-good-text">
          {state.done}
        </p>
      </div>
    );
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-bold">Rate {who}</span>
      <span className="text-xs text-text-2">
        {title} · approved. Takes 10 seconds, or skip it.
      </span>
      <div role="radiogroup" aria-label="Stars" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setStars(n)}
            className="flex size-11 items-center justify-center"
          >
            <Star
              className={`size-7 ${n <= stars ? "fill-accent text-accent" : "text-text-3"}`}
            />
          </button>
        ))}
      </div>
      <span className="text-[13px] font-bold">Would you hire {who} again?</span>
      <div
        role="radiogroup"
        aria-label="Would you hire them again?"
        className="grid grid-cols-2 gap-2"
      >
        {[
          [true, "Yes"],
          [false, "No"],
        ].map(([v, label]) => (
          <button
            key={String(label)}
            type="button"
            role="radio"
            aria-checked={again === v}
            onClick={() => setAgain(v as boolean)}
            className={`h-11 rounded-full border text-[13px] font-bold ${again === v ? "border-accent bg-text text-bg" : "border-border bg-bg"}`}
          >
            {label as string}
          </button>
        ))}
      </div>
      <input
        aria-label="A short note (optional)"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        placeholder="A short note (optional)"
        className="h-12 rounded-xl border border-border bg-bg px-3 text-[15px]"
      />
      <span className="text-xs text-text-3">
        Other owners see your rating on the HBI Network as a verified HBI job.
        It can&apos;t be changed later.
      </span>
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy || stars === 0 || again === null}
          onClick={() =>
            start(async () =>
              setState(await rateProAction(jobId, stars, again!, note)),
            )
          }
          className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send rating"}
        </button>
        <button
          type="button"
          onClick={() => setHidden(true)}
          className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
