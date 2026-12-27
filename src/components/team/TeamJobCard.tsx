"use client";

import { RefNo } from "@/components/RefNo";
import { JobChat, type ChatChannel } from "@/components/jobs/JobChat";
import { useState, useTransition } from "react";
import {
  cancelJobForOwner,
  holdPayment,
  payPro,
  refundOwner,
  remindOwner,
  type ActionState,
} from "@/app/team/actions";
import type { TeamKind } from "@/config/repairs";

const chatChannels: ChatChannel[] = [
  { id: "tenant", label: "Tenant", who: "this job's tenant, the assigned pro and HBI Operations/Admin" },
  { id: "owner", label: "Owner", who: "the property owner, the assigned pro and HBI Operations/Admin" },
];

export type CardPhoto = { label: string; url: string | null };

export type TeamCardData = {
  id: string;
  kind: TeamKind;
  ref: string;
  title: string;
  price: string;
  note: string;
  photos: CardPhoto[];
};

/** Which two actions each kind of job gets (spec: Control center Jobs). */
const actionsFor: Record<TeamKind, { a: string; b: string } | null> = {
  dispute: { a: "Pay the pro", b: "Refund owner" },
  wait: { a: "Remind owner", b: "Cancel job" },
  review: { a: "View photos", b: "Hold payment" },
  late: null, // Reassign and Call pro wait for the running-late rules.
};

type Pending = {
  label: string;
  run: (reason: string) => Promise<ActionState>;
  ask: string;
} | null;

export function TeamJobCard({ job }: { job: TeamCardData }) {
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState<Pending>(null);
  const [reason, setReason] = useState("");
  const [showPhotos, setShowPhotos] = useState(job.kind === "dispute");
  const acts = actionsFor[job.kind];

  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const r = await fn();
      setState(r);
      if (r.done) setConfirm(null);
    });

  const ask = (
    label: string,
    ask: string,
    fn: (reason: string) => Promise<ActionState>,
  ) => {
    setReason("");
    setState({});
    setConfirm({ label, ask, run: fn });
  };

  const onA = () => {
    if (job.kind === "dispute")
      ask("Pay the pro", "Why is the pro getting paid?", (r) =>
        payPro(job.id, r),
      );
    if (job.kind === "wait") run(() => remindOwner(job.id));
    if (job.kind === "review") setShowPhotos((v) => !v);
  };
  const onB = () => {
    if (job.kind === "dispute")
      ask("Refund owner", "Why is the owner getting refunded?", (r) =>
        refundOwner(job.id, r),
      );
    if (job.kind === "wait")
      ask("Cancel job", "Why cancel? Nothing was charged yet.", (r) =>
        cancelJobForOwner(job.id, r),
      );
    if (job.kind === "review")
      ask("Hold payment", "Why hold the payment?", (r) =>
        holdPayment(job.id, r),
      );
  };

  return (
    <div
      id={`job-${job.id}`}
      className="flex scroll-mt-4 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex justify-between gap-2.5">
        <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
          {job.title}
          <RefNo value={job.ref} />
        </span>
        <span className="text-base font-extrabold">{job.price}</span>
      </div>
      <span className="text-[13px] leading-[1.45] text-text-2">{job.note}</span>

      {showPhotos && job.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {job.photos.map((p, i) => (
            <figure key={i} className="flex flex-col gap-1">
              {p.url ? (
                // Signed link to private storage; next/image would need the storage host whitelisted.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.url}
                  alt={`${p.label} photo`}
                  className="h-20 w-full rounded-lg border border-border object-cover"
                />
              ) : (
                <div className="flex h-20 items-center justify-center rounded-lg border border-border bg-surface-2 text-[11px] text-text-2">
                  Not available
                </div>
              )}
              <figcaption className="text-[11px] font-semibold text-text-2">
                {p.label}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {showPhotos && job.photos.length === 0 && (
        <span className="text-xs text-text-2">No photos on this job.</span>
      )}

      {state.done ? (
        <span
          role="status"
          className="text-sm font-bold leading-[1.45] text-good-text"
        >
          {state.done}
        </span>
      ) : confirm ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`why-${job.id}`} className="text-[13px] font-bold">
            {confirm.ask}
          </label>
          <textarea
            id={`why-${job.id}`}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            placeholder="Saved in the log with your name"
            className="resize-none rounded-xl border border-border bg-bg p-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || reason.trim() === ""}
              onClick={() => run(() => confirm.run(reason.trim()))}
              className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-50"
            >
              {busy ? "Saving…" : confirm.label}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirm(null)}
              className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Back
            </button>
          </div>
        </div>
      ) : acts ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onA}
            className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
          >
            {job.kind === "review" && showPhotos
              ? "Hide photos"
              : busy
                ? "Saving…"
                : acts.a}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onB}
            className="h-12 rounded-xl border border-border bg-bg text-sm font-bold disabled:opacity-60"
          >
            {acts.b}
          </button>
        </div>
      ) : (
        <span className="text-xs text-text-2">
          Reassign and Call pro come once the running-late rules are decided.
        </span>
      )}
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      <JobChat jobId={job.id} channels={chatChannels} inline />
    </div>
  );
}
