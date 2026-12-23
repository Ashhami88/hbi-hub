"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import {
  pickQuote,
  switchQuoteJob,
  type ActionState,
} from "@/app/owner/actions";
import { namedPrice } from "@/config/repairs";
import { formatCents, timeLeft } from "@/lib/money";
import type { OwnerQuote } from "@/lib/owner-data";
import { primaryButton, secondaryButton } from "./Section";

const card =
  "flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-4";

/**
 * The owner's quotes on a "Take bids" job (spec 3.2; founder decision D: name,
 * Network rating and checks). Picking one sets the price; paying is the usual
 * Approve and pay step after that.
 */
export function QuotesCard({
  jobId,
  quotes,
  closesAt,
  feePercent,
}: {
  jobId: string;
  quotes: OwnerQuote[];
  closesAt: string | null;
  feePercent: number;
}) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<string | null>(null);
  const [price, setPrice] = useState(namedPrice.start);
  const closed = !closesAt || new Date(closesAt) <= new Date();
  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const r = await fn();
      setState(r);
      if (!r.error) router.refresh();
    });
  const pick = quotes.find((q) => q.quote_id === chosen);

  return (
    <>
      <div className={card}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[15px] font-bold">
            Quotes ({quotes.length})
          </span>
          <span className="text-xs font-bold text-accent">
            {closed
              ? "Quotes closed"
              : `${timeLeft(new Date(closesAt!))} to quote`}
          </span>
        </div>
        {quotes.length === 0 && (
          <span className="text-[13px] leading-snug text-text-2">
            {closed
              ? "No pro quoted in time. You can send it as an open call or name a price below."
              : "No quotes yet. Pros nearby can see it now. This page shows quotes as they come in."}
          </span>
        )}
        {quotes.map((q) => (
          <button
            key={q.quote_id}
            type="button"
            aria-pressed={chosen === q.quote_id}
            onClick={() => setChosen(q.quote_id)}
            className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left ${chosen === q.quote_id ? "border-text bg-bg" : "border-border"}`}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="text-[15px] font-bold">{q.pro_name}</span>
              <span className="text-lg font-extrabold">
                {formatCents(q.amount_cents)}
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs text-text-2">
              <Star aria-hidden size={13} className="text-accent" />
              {q.avg_stars
                ? `${Number(q.avg_stars).toFixed(1)} (${q.reviews} ${q.reviews === 1 ? "review" : "reviews"})`
                : "No reviews yet"}{" "}
              · {q.jobs_done} {q.jobs_done === 1 ? "job" : "jobs"} done
            </span>
            <span className="flex flex-wrap gap-1.5">
              {[
                [q.license_checked, "License checked"],
                [q.insured, "Insured"],
                [q.background_checked, "Background checked"],
              ].map(([ok, label]) => (
                <span
                  key={label as string}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-good text-bg" : "border border-border text-text-3"}`}
                >
                  {ok ? "✓ " : "Not yet: "}
                  {label}
                </span>
              ))}
            </span>
          </button>
        ))}
        {pick && (
          <div className="flex flex-col gap-2 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-text-2">{pick.pro_name}&apos;s quote</span>
              <span className="font-semibold">
                {formatCents(pick.amount_cents)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-2">HBI fee ({feePercent}%)</span>
              <span className="font-semibold">
                {formatCents(pick.fee_cents)}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-2">
              <span className="font-bold">You pay</span>
              <span className="text-lg font-extrabold">
                {formatCents(pick.total_cents)}
              </span>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => pickQuote(jobId, pick.quote_id))}
              className={primaryButton}
            >
              {pending ? "One moment…" : `Pick ${pick.pro_name}'s quote`}
            </button>
            <span className="text-xs text-text-2">
              Next you approve and pay (test money). The other pros are told you
              picked another quote.
            </span>
          </div>
        )}
        {state.error && (
          <p role="alert" className="text-[13px] font-semibold text-warn">
            {state.error}
          </p>
        )}
      </div>

      {(closed || quotes.length === 0) && (
        <div className={card}>
          <span className="text-[15px] font-bold">Send it another way</span>
          <span className="text-[13px] text-text-2">
            Stop taking quotes and send the job to pros now.
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => switchQuoteJob(jobId, "open_call"))}
            className={secondaryButton}
          >
            Send as an open call (HBI&apos;s standard rate)
          </button>
          <div className="flex items-center justify-between rounded-[14px] border border-border bg-bg p-2">
            <button
              type="button"
              aria-label="Lower price by 10 dollars"
              disabled={price <= namedPrice.min}
              onClick={() =>
                setPrice(Math.max(namedPrice.min, price - namedPrice.step))
              }
              className="size-11 rounded-[10px] border border-border text-xl font-bold disabled:opacity-40"
            >
              −
            </button>
            <span className="text-2xl font-extrabold" aria-live="polite">
              {formatCents(price)}
            </span>
            <button
              type="button"
              aria-label="Raise price by 10 dollars"
              onClick={() => setPrice(price + namedPrice.step)}
              className="size-11 rounded-[10px] border border-border text-xl font-bold"
            >
              +
            </button>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(() => switchQuoteJob(jobId, "name_price", price))
            }
            className={secondaryButton}
          >
            Name the price: {formatCents(price)}
          </button>
        </div>
      )}
    </>
  );
}
