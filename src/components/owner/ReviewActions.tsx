"use client";

import { useActionState, useRef, useState } from "react";
import { reportProblem, type ActionState } from "@/app/owner/actions";
import { problemReasons } from "@/config/repairs";
import { ApproveButton } from "./JobButtons";
import { primaryButton, secondaryButton } from "./Section";

/** Under review: Approve, or Report a problem (pick a reason, add a photo, Send to HBI). */
export function ReviewActions({ jobId, reportOnly = false }: { jobId: string; reportOnly?: boolean }) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [photoName, setPhotoName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    reportProblem,
    {},
  );

  if (state.done)
    return (
      <p
        role="status"
        className="text-sm font-bold leading-snug text-good-text"
      >
        {state.done}
      </p>
    );

  if (!reporting)
    return (
      <div className={reportOnly ? "grid grid-cols-1 gap-2" : "grid grid-cols-2 gap-2"}>
        {!reportOnly && (
          <div className="flex flex-col gap-2">
            <ApproveButton jobId={jobId} />
          </div>
        )}
        <button
          type="button"
          onClick={() => setReporting(true)}
          className={secondaryButton}
        >
          Report a problem
        </button>
      </div>
    );

  return (
    <form action={action} className="flex flex-col gap-2.5">
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="reason" value={reason} />
      <p className="text-[13px] leading-snug text-text-2">
        Pick a reason and add a photo. The pro gets one chance to fix it.
      </p>
      <div
        role="radiogroup"
        aria-label="Reason"
        className="flex flex-col gap-2"
      >
        {problemReasons.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={reason === r}
            onClick={() => setReason(r)}
            className={`min-h-11 rounded-xl border text-sm font-semibold ${
              reason === r
                ? "border-accent bg-text text-bg"
                : "border-border bg-surface text-text"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <input
        ref={fileRef}
        type="file"
        name="photo"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => setPhotoName(e.target.files?.[0]?.name ?? "")}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className={secondaryButton}
      >
        {photoName ? "Photo added" : "Add a photo"}
      </button>
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Anything else? (optional)
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-normal"
        />
      </label>
      {reason && photoName && (
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Sending…" : "Send to HBI"}
        </button>
      )}
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      <button
        type="button"
        onClick={() => setReporting(false)}
        className={secondaryButton}
      >
        Back
      </button>
    </form>
  );
}
