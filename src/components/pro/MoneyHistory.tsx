"use client";

import { useMemo, useState } from "react";
import { startOfWeek } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import type { MoneyLine } from "@/lib/pro-data";

type Period = "week" | "month" | "all";

const dot: Record<MoneyLine["kind"], string> = {
  paid: "bg-good",
  trip_fee: "bg-good",
  review: "bg-warn",
  refunded: "bg-text-3",
};

const tag: Record<MoneyLine["kind"], string> = {
  paid: "Paid",
  trip_fee: "Paid",
  review: "Pending",
  refunded: "Refunded",
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

function monthStart(now = new Date()) {
  const p = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const offset = now.getTime() - p.getTime();
  p.setDate(1);
  p.setHours(0, 0, 0, 0);
  return new Date(p.getTime() + offset);
}

const chip = (on: boolean) =>
  `h-9 rounded-full border px-3 text-xs font-bold ${on ? "border-accent bg-accent/15 text-accent" : "border-border bg-surface text-text-2"}`;

/** The pro's money history: filter by period or job, tap a row for the receipt. */
export function MoneyHistory({ lines }: { lines: MoneyLine[] }) {
  const [period, setPeriod] = useState<Period>("month");
  const [job, setJob] = useState("all");
  const [open, setOpen] = useState<string | null>(null);

  const jobs = useMemo(
    () => [...new Set(lines.map((l) => l.jobTitle))].sort(),
    [lines],
  );
  const shown = useMemo(() => {
    const from =
      period === "week"
        ? startOfWeek().getTime()
        : period === "month"
          ? monthStart().getTime()
          : 0;
    return lines.filter(
      (l) =>
        new Date(l.at).getTime() >= from && (job === "all" || l.jobTitle === job),
    );
  }, [lines, period, job]);

  const paid = shown
    .filter((l) => l.kind === "paid" || l.kind === "trip_fee")
    .reduce((n, l) => n + l.amount_cents, 0);
  const pending = shown
    .filter((l) => l.kind === "review")
    .reduce((n, l) => n + l.amount_cents, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Period">
        {(
          [
            ["week", "This week"],
            ["month", "This month"],
            ["all", "All"],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={period === v} onClick={() => setPeriod(v)} className={chip(period === v)}>
            {label}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-[11px] font-bold text-text-2">
        Job
        <select value={job} onChange={(e) => setJob(e.target.value)} className="h-10 rounded-xl border border-border bg-surface px-2 text-xs text-text">
          <option value="all">All jobs</option>
          {jobs.map((j) => (
            <option key={j} value={j}>{j}</option>
          ))}
        </select>
      </label>
      <p className="text-[13px] text-text-2">
        Paid <b className="text-accent">{formatCents(paid)}</b>
        {pending > 0 && <> · Pending <b>{formatCents(pending)}</b></>} · {shown.length} {shown.length === 1 ? "entry" : "entries"}
      </p>
      {shown.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-text-2">
          Nothing here for these filters. When you finish a job, it shows up here from review to paid.
        </div>
      ) : (
        <ol className="flex flex-col" aria-label="Money history">
          {shown.map((l) => {
            const isOpen = open === l.key;
            return (
              <li key={l.key} className="border-t border-border">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : l.key)}
                  className="flex w-full items-start gap-3 py-3 text-left"
                >
                  <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[l.kind]}`} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-bold">{l.title}</span>
                    <span className="text-xs text-text-2">
                      {l.note ? `${l.note} · ` : ""}
                      {when(l.at)}
                    </span>
                    <span className="self-start rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-text-2">
                      {tag[l.kind]}
                    </span>
                  </span>
                  <span className={`text-[15px] font-extrabold ${l.kind === "review" ? "" : "text-accent"}`}>
                    {l.kind === "review" ? "" : "+"}
                    {formatCents(l.amount_cents)}
                  </span>
                </button>
                {isOpen && (
                  <dl className="mb-3 ml-5 flex flex-col gap-1 rounded-xl border border-border bg-surface p-3 text-xs">
                    <div className="flex justify-between"><dt className="text-text-2">Job</dt><dd className="font-bold">{l.jobTitle}</dd></div>
                    <div className="flex justify-between"><dt className="text-text-2">Agreed job pay</dt><dd className="font-bold">{formatCents(l.amount_cents)}</dd></div>
                    <div className="flex justify-between"><dt className="text-text-2">HBI fee deducted</dt><dd className="font-bold">$0.00</dd></div>
                    <div className="flex justify-between border-t border-border pt-1"><dt className="font-bold">You earn</dt><dd className="font-extrabold text-accent">{formatCents(l.amount_cents)}</dd></div>
                  </dl>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
