"use client";

import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acceptOffer, declineOffer, type ActionState } from "@/app/pro/actions";
import { issueLabel, tierDeadline, tierLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import type { Offer } from "@/lib/pro-data";
import { areaMatchLabel, type AreaMatchStatus } from "@/config/serviceArea";

const box = "flex flex-col gap-1 rounded-xl bg-bg p-3";
const label = "text-xs text-text-2";

/**
 * One job offer (prototype Offers tab): area only, a 2-minute countdown,
 * first to accept takes it. When the time runs out it counts as a pass.
 */
export function OfferCard({
  offer,
  expirySeconds,
  moreWaiting,
  areaMatch = "unknown",
}: {
  offer: Offer;
  expirySeconds: number;
  moreWaiting: number;
  areaMatch?: AreaMatchStatus;
}) {
  const router = useRouter();
  const [left, setLeft] = useState(expirySeconds);
  const [result, setResult] = useState<"passed" | "expired" | null>(null);
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();

  useEffect(() => {
    if (result) return;
    if (left <= 0) {
      start(async () => {
        await declineOffer(offer.job_id);
        setResult("expired");
      });
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, result, offer.job_id]);

  const next = () => {
    setResult(null);
    setState({});
    router.refresh();
  };

  if (result) {
    return (
      <div className="mt-10 flex flex-col items-center gap-2.5 rounded-[18px] border border-border bg-surface p-6 text-center">
        <span className="text-lg font-bold">
          {result === "expired" ? "Offer timed out" : "Offer passed"}
        </span>
        <span className="text-sm leading-normal text-text-2">
          The {offer.title.toLowerCase()} goes back out to the network.
          You&apos;ll get the next offer that fits your trade and area.
        </span>
        <button
          type="button"
          onClick={next}
          className="mt-2 h-[50px] w-full rounded-[14px] bg-text text-[15px] font-extrabold text-bg"
        >
          Show the next offer
        </button>
      </div>
    );
  }

  const mm = Math.floor(Math.max(left, 0) / 60);
  const ss = String(Math.max(left, 0) % 60).padStart(2, "0");
  const pay = formatCents(offer.pro_amount_cents);

  return (
    <>
      <div className="flex flex-col items-center gap-2.5 pt-2.5 pb-1">
        <div
          className="relative flex h-[76px] w-[76px] items-center justify-center"
          role="img"
          aria-label={`Offer expires in ${mm} minutes ${ss} seconds`}
        >
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="34" fill="none" stroke="var(--border)" strokeWidth="4" />
            <circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 34}
              strokeDashoffset={2 * Math.PI * 34 * (1 - Math.max(left, 0) / expirySeconds)}
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          <span className="text-[17px] font-extrabold tabular-nums">
            {mm}:{ss}
          </span>
        </div>
        <span className="text-lg font-bold">New job offer</span>
        <span className="text-[13px] text-text-2" aria-live="off">
          First to accept takes it
        </span>
      </div>

      <div className="flex flex-col gap-3.5 glass pulse-gold rounded-[20px] border border-accent/70 p-[18px]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2 text-[17px] font-bold">
              {offer.title}
              <RefNo value={jobNo(offer.job_no)} />
            </span>
            {!offer.title
              .toLowerCase()
              .startsWith(issueLabel(offer.issue).toLowerCase()) && (
              <span className="text-[13px] text-text-2">
                {issueLabel(offer.issue)}
              </span>
            )}
          </div>
          <span className="whitespace-nowrap rounded-full bg-text px-2.5 py-[5px] text-xs font-bold text-bg">
            {tierLabel(offer.tier).split(" · ")[0]}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className={box}>
            <span className={label}>You earn</span>
            <span className="text-2xl font-extrabold text-accent">{pay}</span>
            <span className="text-[11px] leading-tight text-text-2">
              100% of the job price. No HBI fee comes out of your pay.
            </span>
          </div>
          <div className={box}>
            <span className={label}>Timing</span>
            <span className="text-[15px] font-bold">
              {tierDeadline[offer.tier]}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={label}>Area</span>
          <span className="text-sm font-semibold">
            {offer.area || "Area shows soon"}
          </span>
          {areaMatch !== "unknown" && (
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                areaMatch === "within"
                  ? "border-good text-good-text"
                  : areaMatch === "outside"
                    ? "border-warn text-warn"
                    : "border-border text-text-2"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${areaMatch === "within" ? "bg-good" : areaMatch === "outside" ? "bg-warn" : "bg-text-3"}`}
              />
              {areaMatchLabel[areaMatch]}
            </span>
          )}
          <span className="text-xs text-text-2">
            Exact address shows after you accept
          </span>
        </div>
        <span className="text-xs text-text-2">
          Timing tiers: Urgent = same day · Standard = 3 to 5 days · Premium =
          next day
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await declineOffer(offer.job_id);
              if (r.error) setState(r);
              else setResult("passed");
            })
          }
          className="h-[54px] rounded-[14px] border border-border bg-transparent text-base font-bold text-text disabled:opacity-60"
        >
          Decline
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => setState((await acceptOffer(offer.job_id)) ?? {}))
          }
          className="h-[54px] rounded-[14px] bg-accent text-base font-extrabold text-bg disabled:opacity-60"
        >
          {pending ? "One moment…" : `Accept ${pay}`}
        </button>
      </div>
      {state.error && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3.5"
        >
          <span className="text-sm font-semibold text-warn">{state.error}</span>
          <button
            type="button"
            onClick={next}
            className="h-11 rounded-xl border border-border text-sm font-bold"
          >
            Show the next offer
          </button>
        </div>
      )}
      {moreWaiting > 0 && (
        <p className="text-center text-xs text-text-2">
          {moreWaiting} more {moreWaiting === 1 ? "offer" : "offers"} waiting
          after this one
        </p>
      )}
    </>
  );
}
