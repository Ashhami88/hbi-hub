"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { acceptOffer, sendQuote, type ActionState } from "@/app/pro/actions";
import { RefNo } from "@/components/RefNo";
import {
  boardTag,
  clampQuote,
  matchesWhen,
  quoteMaxCents,
  quoteMinCents,
  quoteStepCents,
  type BoardJob,
  type BoardWhen,
} from "@/config/board";
import { jobNo } from "@/config/refs";
import { issueLabel, issues, tierDeadline, tierLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";

const whens: { id: BoardWhen; label: string }[] = [
  { id: "all", label: "All" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
];

/**
 * The Job board (spec 3.1, prototype "Pick your offers"): every open job this
 * pro may take, by area only. Set-price jobs are first to accept; "Take bids"
 * jobs take a quote. Offers stays the one-at-a-time view.
 */
export function JobBoard({ jobs }: { jobs: BoardJob[] }) {
  const [when, setWhen] = useState<BoardWhen>("all");
  const [type, setType] = useState("all");
  const [open, setOpen] = useState<string | null>(null);

  const types = issues.filter((i) => jobs.some((j) => j.issue === i.id));
  const shown = jobs.filter(
    (j) => matchesWhen(j, when) && (type === "all" || j.issue === type),
  );
  const forYou = shown.filter((j) => j.for_you);
  const near = shown.filter((j) => !j.for_you);

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xl font-extrabold">Pick your offers</h2>
        <span className="text-[13px] text-text-2">
          Tap any offer to see the details
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label="When"
          className="flex gap-1 rounded-full border border-border bg-surface p-1"
        >
          {whens.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={when === w.id}
              onClick={() => setWhen(w.id)}
              className={`h-8 rounded-full px-3 text-[13px] font-bold ${when === w.id ? "bg-text text-bg" : "text-text-2"}`}
            >
              {w.label}
            </button>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">Type of job</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="h-10 appearance-none rounded-full border border-border bg-surface pr-8 pl-3.5 text-[13px] font-bold"
          >
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute top-3 right-3 text-text-2"
          />
        </label>
      </div>

      {shown.length === 0 && (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-[18px] border border-border bg-surface p-6 text-center">
          <span className="text-lg font-bold">Nothing open right now</span>
          <span className="text-sm leading-normal text-text-2">
            {jobs.length
              ? "No jobs match these filters. Try All."
              : "New jobs show here as owners send them. This page checks again every 30 seconds."}
          </span>
        </div>
      )}

      {forYou.length > 0 && (
        <Group title="JUST FOR YOU" note="An owner asked for you">
          {forYou.map((j) => (
            <Card
              key={j.job_id}
              job={j}
              open={open === j.job_id}
              onToggle={() => setOpen(open === j.job_id ? null : j.job_id)}
            />
          ))}
        </Group>
      )}
      {near.length > 0 && (
        <Group title="OPEN NEAR YOU" note="First to accept takes it">
          {near.map((j) => (
            <Card
              key={j.job_id}
              job={j}
              open={open === j.job_id}
              onToggle={() => setOpen(open === j.job_id ? null : j.job_id)}
            />
          ))}
        </Group>
      )}
    </div>
  );
}

function Group({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <span className="text-xs font-bold tracking-wide text-text-2">
        {title} · <span className="font-semibold normal-case">{note}</span>
      </span>
      {children}
    </section>
  );
}

function Card({
  job,
  open,
  onToggle,
}: {
  job: BoardJob;
  open: boolean;
  onToggle: () => void;
}) {
  const tag = boardTag(job);
  const pay =
    job.kind === "set"
      ? formatCents(job.pro_amount_cents ?? 0)
      : job.my_quote_cents
        ? formatCents(job.my_quote_cents)
        : "Quote";
  return (
    <div
      className={`flex flex-col rounded-2xl border bg-surface ${job.for_you ? "border-accent" : "border-border"}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex items-start justify-between gap-3 px-4 py-3.5 text-left"
      >
        <span className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
            {job.title}
            <RefNo value={jobNo(job.job_no)} />
          </span>
          <span className="text-xs text-text-2">
            {tierDeadline[job.tier]} · {job.area || "Area shows soon"}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-[15px] font-extrabold">{pay}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${job.for_you ? "bg-accent text-bg" : tag === "Quote sent" ? "bg-good text-bg" : "border border-border text-text-2"}`}
          >
            {tag}
          </span>
        </span>
      </button>
      {open && <Details job={job} />}
    </div>
  );
}

function Details({ job }: { job: BoardJob }) {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const [quote, setQuote] = useState(job.my_quote_cents ?? clampQuote(15000));

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 pt-3 pb-4">
      <div className="flex flex-col gap-1 text-[13px]">
        <span>
          <span className="text-text-2">Job:</span> {issueLabel(job.issue)} ·{" "}
          {tierLabel(job.tier).split(" · ")[0]}
        </span>
        <span>
          <span className="text-text-2">Area:</span>{" "}
          {job.area || "Area shows soon"}
        </span>
        <span className="text-xs text-text-2">
          Exact address shows once the job is yours
        </span>
      </div>

      {job.kind === "set" ? (
        <>
          <span className="text-sm">
            You earn{" "}
            <b className="text-lg">{formatCents(job.pro_amount_cents ?? 0)}</b>
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => setState((await acceptOffer(job.job_id)) ?? {}))
            }
            className="h-12 rounded-[14px] bg-good text-[15px] font-extrabold text-bg disabled:opacity-60"
          >
            {pending
              ? "One moment…"
              : `Accept ${formatCents(job.pro_amount_cents ?? 0)}`}
          </button>
        </>
      ) : (
        <>
          <span className="text-[13px] leading-snug text-text-2">
            The owner wants quotes. Set your price and send it.{" "}
            {job.quote_count === 0
              ? "No one has quoted yet."
              : `${job.quote_count} ${job.quote_count === 1 ? "pro has" : "pros have"} quoted${job.my_quote_cents ? ", you included" : ""}.`}
            {job.closes_at &&
              ` Quotes close ${new Date(job.closes_at).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" })}.`}
          </span>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-bg p-2">
            <button
              type="button"
              aria-label="Lower by $10"
              disabled={quote <= quoteMinCents}
              onClick={() => setQuote(clampQuote(quote - quoteStepCents))}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border disabled:opacity-40"
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <span className="text-2xl font-extrabold" aria-live="polite">
              {formatCents(quote)}
            </span>
            <button
              type="button"
              aria-label="Raise by $10"
              disabled={quote >= quoteMaxCents}
              onClick={() => setQuote(clampQuote(quote + quoteStepCents))}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border disabled:opacity-40"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          <span className="text-xs text-text-2">
            This is what you earn. The owner also pays HBI&apos;s fee on top.
            You can change your quote until the owner picks one.
          </span>
          <button
            type="button"
            disabled={pending || quote === job.my_quote_cents}
            onClick={() =>
              start(async () => setState(await sendQuote(job.job_id, quote)))
            }
            className="h-12 rounded-[14px] bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
          >
            {pending
              ? "Sending…"
              : job.my_quote_cents
                ? `Change quote to ${formatCents(quote)}`
                : `Send quote · ${formatCents(quote)}`}
          </button>
        </>
      )}
      {state.error && (
        <p role="alert" className="text-[13px] font-semibold text-warn">
          {state.error}
        </p>
      )}
      {state.done && (
        <p className="text-[13px] font-bold text-good-text">{state.done}</p>
      )}
    </div>
  );
}
