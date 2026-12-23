"use client";

import { useState, useTransition } from "react";
import {
  closeTenantReport,
  sendReportToOwner,
  type ActionState,
} from "@/app/team/actions";
import { issueLabel, tiers, type TimingTier } from "@/config/repairs";

export type TenantReportCardData = {
  id: string;
  ticket_no: number;
  issue: string;
  details: string;
  sub: string; // place · tenant · when
  photoUrl: string | null;
  cameBackTitle: string | null;
  ownerPremium: boolean;
  priceNote: string; // what the owner would pay, and whether it auto-approves
};

/** A tenant's report waiting for HBI: send it to the owner as a repair, or close it with a note. */
export function TenantReportCard({ report }: { report: TenantReportCardData }) {
  const [state, setState] = useState<ActionState>({});
  const [busy, start] = useTransition();
  const [mode, setMode] = useState<"none" | "send" | "close">("none");
  const [tier, setTier] = useState<TimingTier>(
    report.issue === "leak" ||
      report.issue === "no_heat" ||
      report.issue === "lock"
      ? "urgent"
      : "standard",
  );
  const [note, setNote] = useState("");
  const choices = tiers.filter((t) => !t.premiumOnly || report.ownerPremium);

  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const r = await fn();
      setState(r);
      if (r.done) setMode("none");
    });

  return (
    <div
      id={`report-${report.id}`}
      className="flex scroll-mt-4 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex justify-between gap-2.5">
        <span className="text-[15px] font-bold">
          Tenant report #{report.ticket_no}:{" "}
          {issueLabel(report.issue).toLowerCase()}
        </span>
      </div>
      <span className="text-[13px] leading-[1.45] text-text-2">
        {report.details ? `"${report.details}" ` : ""}
        {report.sub}
        {report.cameBackTitle
          ? ` · Came back after: ${report.cameBackTitle}`
          : ""}
      </span>
      {report.photoUrl && (
        // Signed link to private storage.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={report.photoUrl}
          alt="Tenant's photo of the problem"
          className="h-32 w-full rounded-lg border border-border object-cover"
        />
      )}

      {state.done ? (
        <span
          role="status"
          className="text-sm font-bold leading-[1.45] text-good-text"
        >
          {state.done}
        </span>
      ) : mode === "send" ? (
        <div className="flex flex-col gap-2">
          <span id={`tier-${report.id}`} className="text-[13px] font-bold">
            How fast?
          </span>
          <div
            role="radiogroup"
            aria-labelledby={`tier-${report.id}`}
            className="grid grid-cols-3 gap-2"
          >
            {choices.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tier === t.id}
                onClick={() => setTier(t.id)}
                className={`h-11 rounded-xl border text-xs font-bold ${tier === t.id ? "border-text bg-text text-bg" : "border-border bg-bg"}`}
              >
                {t.label.replace(" · next day", "")}
              </button>
            ))}
          </div>
          <span className="text-xs text-text-2">{report.priceNote}</span>
          <label
            htmlFor={`note-${report.id}`}
            className="text-[13px] font-bold"
          >
            Note for the owner (optional)
          </label>
          <textarea
            id={`note-${report.id}`}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            className="resize-none rounded-xl border border-border bg-bg p-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => sendReportToOwner(report.id, tier, note.trim()))
              }
              className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send to owner"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("none")}
              className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Back
            </button>
          </div>
        </div>
      ) : mode === "close" ? (
        <div className="flex flex-col gap-2">
          <label
            htmlFor={`close-${report.id}`}
            className="text-[13px] font-bold"
          >
            Why close it? The tenant sees this note.
          </label>
          <textarea
            id={`close-${report.id}`}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="For example: answered by phone, no repair needed"
            className="resize-none rounded-xl border border-border bg-bg p-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || note.trim() === ""}
              onClick={() =>
                run(() => closeTenantReport(report.id, note.trim()))
              }
              className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-50"
            >
              {busy ? "Saving…" : "Close report"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("none")}
              className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
            >
              Back
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setNote("");
              setState({});
              setMode("send");
            }}
            className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg"
          >
            Send to owner
          </button>
          <button
            type="button"
            onClick={() => {
              setNote("");
              setState({});
              setMode("close");
            }}
            className="h-12 rounded-xl border border-border bg-bg text-sm font-bold"
          >
            Close
          </button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
    </div>
  );
}
