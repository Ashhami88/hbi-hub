"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { issues } from "@/config/repairs";
import { reportProblem, type TenantState } from "@/app/tenant/actions";
import { bigButton } from "./bits";

/** Report a problem (spec 3.4): what's wrong, tell us more, a photo, Send to HBI. */
export function ReportForm({
  again,
}: {
  again?: { jobId: string; title: string };
}) {
  const [state, action, pending] = useActionState<TenantState, FormData>(
    reportProblem,
    {},
  );
  const [issue, setIssue] = useState("");
  const [photoName, setPhotoName] = useState("");

  if (state.done === "sent") {
    return (
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col items-center gap-2 pt-6 pb-1 text-center">
          <div className="flex size-[60px] items-center justify-center rounded-full bg-good">
            <Check aria-hidden size={30} strokeWidth={3} className="text-bg" />
          </div>
          <h2 className="text-xl font-extrabold">Request received</h2>
          <span className="text-[13px] text-text-2">
            {state.issue} · Ticket #{state.ticket}
          </span>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 text-[13px] leading-normal text-text-2">
          HBI looks at your report first and books a pro if needed. You&apos;ll
          get 24-hour notice before anyone comes in. Then the pro&apos;s name
          and arrival time show on your Home screen.
        </div>
        {state.photoFailed && (
          <p role="alert" className="text-sm font-semibold text-warn">
            Your report was sent, but the photo didn&apos;t upload. HBI may ask
            you for one.
          </p>
        )}
        <Link href="/tenant" className={bigButton}>
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Report a problem</h2>
        <span className="text-[13px] text-text-2">
          HBI looks at every report and books a pro if needed.
        </span>
      </div>
      {again && (
        <div className="rounded-xl border border-accent p-3 text-[13px]">
          Linked to your earlier order: {again.title}.
          <input type="hidden" name="again" value={again.jobId} />
        </div>
      )}

      <span id="whats-wrong" className="text-[13px] font-bold">
        What&apos;s wrong?
      </span>
      <div
        role="radiogroup"
        aria-labelledby="whats-wrong"
        className="grid grid-cols-2 gap-2"
      >
        {issues.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={issue === o.id}
            onClick={() => setIssue(o.id)}
            className={`h-[46px] rounded-xl border text-sm font-semibold ${
              issue === o.id
                ? "border-text bg-text text-bg"
                : "border-border bg-surface text-text"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <input type="hidden" name="issue" value={issue} />

      <label htmlFor="tenant-details" className="text-[13px] font-bold">
        Tell us more
      </label>
      <textarea
        id="tenant-details"
        name="details"
        rows={3}
        maxLength={1000}
        placeholder="Where is it, and when did it start?"
        className="rounded-xl border border-border bg-surface p-3 text-sm"
      />

      <span className="text-[13px] font-bold">Photo</span>
      <label className="flex h-[52px] cursor-pointer items-center justify-center rounded-xl border border-dashed border-border bg-surface text-sm font-semibold text-text-2">
        {photoName || "Add a photo (optional)"}
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          capture="environment"
          className="sr-only"
          onChange={(e) => setPhotoName(e.target.files?.[0]?.name ?? "")}
        />
      </label>

      {state.error && (
        <p role="alert" className="text-sm font-semibold text-warn">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending || !issue} className={bigButton}>
        {pending ? "Sending…" : "Send to HBI"}
      </button>
    </form>
  );
}
