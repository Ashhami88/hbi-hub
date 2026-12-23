"use client";

import { useState, useTransition } from "react";
import {
  approveJob,
  cancelJob,
  payJob,
  setAutoApproveLimit,
  type ActionState,
} from "@/app/owner/actions";
import { formatCents } from "@/lib/money";
import { autoApprove } from "@/config/repairs";
import { primaryButton, secondaryButton } from "./Section";

function useAction() {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionState>) =>
    start(async () => setState(await fn()));
  return { state, pending, run };
}

function Result({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p role="alert" className="text-[13px] font-semibold text-warn">
        {state.error}
      </p>
    );
  if (state.done)
    return (
      <p role="status" className="text-sm font-bold text-good-text">
        {state.done}
      </p>
    );
  return null;
}

export function PayButton({
  jobId,
  totalCents,
}: {
  jobId: string;
  totalCents: number;
}) {
  const { state, pending, run } = useAction();
  if (state.done) return <Result state={state} />;
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => payJob(jobId))}
        className={primaryButton}
      >
        {pending ? "Paying…" : `Approve and pay ${formatCents(totalCents)}`}
      </button>
      <Result state={state} />
    </>
  );
}

export function ApproveButton({ jobId }: { jobId: string }) {
  const { state, pending, run } = useAction();
  if (state.done) return <Result state={state} />;
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => approveJob(jobId))}
        className="h-12 rounded-xl bg-good text-[15px] font-extrabold text-bg disabled:opacity-60"
      >
        {pending ? "Approving…" : "Approve"}
      </button>
      <Result state={state} />
    </>
  );
}

/** Cancel with a confirm step that says what it costs (spec 4.1 item 6). */
export function CancelButton({
  jobId,
  rule,
  paid,
  tripFeeCents,
}: {
  jobId: string;
  rule: "free" | "trip_fee";
  paid: boolean;
  tripFeeCents: number;
}) {
  const { state, pending, run } = useAction();
  const [asking, setAsking] = useState(false);
  if (state.done) return <Result state={state} />;
  const cost =
    rule === "free"
      ? paid
        ? "Free. You get a full refund."
        : "Free. Nothing has been charged yet."
      : tripFeeCents > 0
        ? `A pro already accepted, so a ${formatCents(tripFeeCents)} trip fee applies. The rest is refunded.`
        : "A pro already accepted. The trip fee is $0 for now, so you get a full refund.";
  if (!asking)
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={secondaryButton}
      >
        Cancel this request
      </button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <p className="text-[13px] text-text-2">{cost}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setAsking(false)}
          className={secondaryButton}
        >
          Keep it
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => cancelJob(jobId))}
          className={primaryButton}
        >
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
      </div>
      <Result state={state} />
    </div>
  );
}

/** Auto-approve limit stepper: $25 steps (spec 3.3). Saves on each tap. */
export function LimitStepper({ cents }: { cents: number }) {
  const [value, setValue] = useState(cents);
  const { state, pending, run } = useAction();
  const change = (next: number) => {
    if (next < autoApprove.min || next > autoApprove.max) return;
    setValue(next);
    run(() => setAutoApproveLimit(next));
  };
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
      <span className="text-[15px] font-bold">Auto-approve limit</span>
      <span className="text-[13px] leading-snug text-text-2">
        Jobs up to this amount (including HBI&apos;s fee) are charged and start
        without waiting for you.
      </span>
      <div className="flex items-center justify-between rounded-[14px] border border-border bg-bg p-2">
        <button
          type="button"
          aria-label="Lower the limit by 25 dollars"
          disabled={pending || value <= autoApprove.min}
          onClick={() => change(value - autoApprove.step)}
          className="size-12 rounded-[10px] border border-border text-[22px] font-bold disabled:opacity-40"
        >
          −
        </button>
        <span className="text-[28px] font-extrabold" aria-live="polite">
          {formatCents(value)}
        </span>
        <button
          type="button"
          aria-label="Raise the limit by 25 dollars"
          disabled={pending || value >= autoApprove.max}
          onClick={() => change(value + autoApprove.step)}
          className="size-12 rounded-[10px] border border-border text-[22px] font-bold disabled:opacity-40"
        >
          +
        </button>
      </div>
      {state.error && <Result state={state} />}
    </div>
  );
}
