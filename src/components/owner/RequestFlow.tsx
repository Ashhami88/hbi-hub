"use client";

import { jobNo } from "@/config/refs";
import { useActionState, useState } from "react";
import Link from "next/link";
import { requestRepair, type ActionState } from "@/app/owner/actions";
import {
  issueLabel,
  issues,
  namedPrice,
  routes,
  statusLabel,
  tierLabel,
  tiers,
  type JobRoute,
  type RepairIssue,
  type TimingTier,
} from "@/config/repairs";
import { feeCents, formatCents } from "@/lib/money";
import type { OwnerProperty } from "@/lib/owner-data";

type Props = {
  properties: OwnerProperty[];
  plan: "standard" | "premium";
  prices: Record<RepairIssue, number>;
  quoteHours: number;
  feePercent: number;
  autoApproveLimitCents: number;
  /** "Request this pro" from the HBI Network: the job goes to this pro first. */
  requestedPro?: { id: string; name: string } | null;
};

const pick = (on: boolean) =>
  on ? "border-accent bg-text text-bg" : "border-border bg-surface text-text";
const nextButton =
  "glow h-[54px] rounded-[14px] bg-text text-base font-extrabold text-bg disabled:opacity-50";

function StepTitle({
  n,
  title,
  sub,
}: {
  n: number;
  title: string;
  sub?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-bold text-text-2">STEP {n} OF 3</span>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {sub && <span className="text-[13px] text-text-2">{sub}</span>}
    </div>
  );
}

/** Request a repair: what, how fast, who does it (spec 3.3, owner prototype). */
export function RequestFlow({
  properties,
  plan,
  prices,
  feePercent,
  quoteHours,
  autoApproveLimitCents,
  requestedPro,
}: Props) {
  const places = properties.flatMap((p) =>
    p.units.length
      ? p.units.map((u) => ({
          value: `${p.id}:${u.id}`,
          label: `${p.name} · ${u.label}`,
        }))
      : [{ value: `${p.id}:`, label: p.name }],
  );
  const [step, setStepState] = useState(1);
  const setStep = (n: number) => {
    setStepState(n);
    window.scrollTo({ top: 0 });
  };
  const [place, setPlace] = useState(places[0]?.value ?? "");
  const [issue, setIssue] = useState<RepairIssue>("leak");
  const [tier, setTier] = useState<TimingTier>("standard");
  const [route, setRoute] = useState<JobRoute>("open_call");
  const [price, setPrice] = useState(namedPrice.start);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    requestRepair,
    {},
  );
  const dup =
    state.duplicate?.place === place && state.duplicate?.issue === issue
      ? state.duplicate
      : null;

  if (places.length === 0) {
    return (
      <p className="pt-4 text-sm text-text-2">
        You don&apos;t have a property set up yet. HBI adds your properties for
        you.
      </p>
    );
  }

  const placeLabel = places.find((p) => p.value === place)?.label ?? "";
  const summary = `${issueLabel(issue)} · ${placeLabel}`;
  const proCents = route === "name_price" ? price : prices[issue];
  const fee = feeCents(proCents ?? 0, feePercent);
  const total = (proCents ?? 0) + fee;

  return (
    <form action={action} className="flex flex-col gap-3.5 pt-1">
      <input type="hidden" name="place" value={place} />
      <input type="hidden" name="issue" value={issue} />
      <input type="hidden" name="tier" value={tier} />
      <input type="hidden" name="route" value={route} />
      <input type="hidden" name="price" value={price} />
      {requestedPro && (
        <input type="hidden" name="pro" value={requestedPro.id} />
      )}
      {requestedPro && (
        <div className="flex flex-col gap-1 rounded-2xl border border-accent bg-surface p-3.5">
          <span className="text-[13px] font-bold">
            Sending to {requestedPro.name} first
          </span>
          <span className="text-xs text-text-2">
            They get it first: 2 hours for Urgent, 12 hours otherwise, after you
            pay. If they pass or don&apos;t answer, it goes to all fitting pros.
          </span>
          <Link
            href="/owner/request"
            className="self-start text-xs font-semibold text-text-2 underline"
          >
            Send to all pros instead
          </Link>
        </div>
      )}

      {step === 1 && (
        <>
          <StepTitle n={1} title="What needs fixing?" />
          <span className="text-[13px] font-bold">Property</span>
          <div
            role="radiogroup"
            aria-label="Property"
            className="flex flex-col gap-2"
          >
            {places.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={place === p.value}
                onClick={() => setPlace(p.value)}
                className={`min-h-12 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold ${pick(place === p.value)}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-[13px] font-bold">Issue</span>
          <div
            role="radiogroup"
            aria-label="Issue"
            className="grid grid-cols-2 gap-2"
          >
            {issues.map((i) => (
              <button
                key={i.id}
                type="button"
                role="radio"
                aria-checked={issue === i.id}
                onClick={() => setIssue(i.id)}
                className={`h-[46px] rounded-xl border text-sm font-semibold ${pick(issue === i.id)}`}
              >
                {i.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStep(2)}
            className={nextButton}
          >
            Next · Pick the speed
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <StepTitle n={2} title="How fast?" sub={summary} />
          <div
            role="radiogroup"
            aria-label="Speed"
            className="flex flex-col gap-2"
          >
            {tiers.map((t) => {
              const locked = t.premiumOnly && plan !== "premium";
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={tier === t.id}
                  disabled={locked}
                  onClick={() => setTier(t.id)}
                  className={`flex flex-col gap-1 rounded-[14px] border p-3.5 text-left disabled:opacity-45 ${pick(tier === t.id)}`}
                >
                  <span className="text-base font-bold">{t.label}</span>
                  <span
                    className={`text-[13px] ${tier === t.id ? "opacity-70" : "text-text-2"}`}
                  >
                    {locked ? "Needs the Premium plan." : t.note}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setStep(3)}
            className={nextButton}
          >
            Next · Choose who does it
          </button>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="text-sm font-bold text-text-2"
          >
            Back
          </button>
        </>
      )}

      {step === 3 && (
        <>
          <StepTitle
            n={3}
            title="Who does it?"
            sub={`${summary} · ${tierLabel(tier)}`}
          />
          <div
            role="radiogroup"
            aria-label="Who does it"
            className="grid grid-cols-3 gap-2"
          >
            {routes
              .filter((r) => !(requestedPro && r.id === "take_bids"))
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={route === r.id}
                  onClick={() => setRoute(r.id)}
                  className={`h-[46px] rounded-xl border text-sm font-bold ${pick(route === r.id)}`}
                >
                  {r.label}
                </button>
              ))}
          </div>
          {route === "take_bids" ? (
            <div className="rounded-[14px] border border-border bg-surface p-3.5 text-[13px] leading-normal text-text-2">
              Pros in the HBI network send you their price. Quotes stay open{" "}
              {quoteHours} hours. You see each pro&apos;s name, rating and
              checks, pick one, then approve and pay. Nothing is paid until you
              pick.
            </div>
          ) : route === "open_call" ? (
            <div className="rounded-[14px] border border-border bg-surface p-3.5 text-[13px] leading-normal text-text-2">
              The job goes out to every on-call pro in the HBI network nearby.
              The first licensed pro to accept takes it, at HBI&apos;s standard
              rate.
            </div>
          ) : (
            <>
              <span className="text-[13px] text-text-2">
                Set what you want to pay. The network is wide, so someone takes
                it.
              </span>
              <div className="flex items-center justify-between rounded-[14px] border border-border bg-surface p-2">
                <button
                  type="button"
                  aria-label="Lower price by 10 dollars"
                  disabled={price <= namedPrice.min}
                  onClick={() =>
                    setPrice(Math.max(namedPrice.min, price - namedPrice.step))
                  }
                  className="size-12 rounded-[10px] border border-border bg-bg text-[22px] font-bold disabled:opacity-40"
                >
                  −
                </button>
                <span className="text-[28px] font-extrabold" aria-live="polite">
                  {formatCents(price)}
                </span>
                <button
                  type="button"
                  aria-label="Raise price by 10 dollars"
                  onClick={() => setPrice(price + namedPrice.step)}
                  className="size-12 rounded-[10px] border border-border bg-bg text-[22px] font-bold"
                >
                  +
                </button>
              </div>
            </>
          )}

          {route !== "take_bids" && (
            <div className="flex flex-col gap-2 rounded-[14px] border border-border bg-surface p-3.5 text-sm">
              <div className="flex justify-between">
                <span className="text-text-2">
                  {route === "name_price"
                    ? "Your price for the pro"
                    : "Pro's rate (sample)"}
                </span>
                <span className="font-semibold">
                  {formatCents(proCents ?? 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-2">HBI fee ({feePercent}%)</span>
                <span className="font-semibold">{formatCents(fee)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border pt-2">
                <span className="font-bold">You pay</span>
                <span className="text-xl font-extrabold">
                  {formatCents(total)}
                </span>
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            Anything the pro should know? (optional)
            <textarea
              name="note"
              rows={2}
              maxLength={500}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-normal"
            />
          </label>

          {state.error && (
            <p role="alert" className="text-[13px] font-semibold text-warn">
              {state.error}
            </p>
          )}
          {dup ? (
            <div
              role="alert"
              className="flex flex-col gap-2.5 rounded-2xl border border-warn bg-surface p-4"
            >
              <span className="text-[15px] font-bold text-warn">
                Already open
              </span>
              <span className="text-[13px] leading-snug text-text-2">
                Job {jobNo(dup.jobNo)} is already open for this place and
                problem ({statusLabel[dup.status].toLowerCase()}). The same
                number means the same job.
              </span>
              <Link
                href={`/owner/request/${dup.jobId}`}
                className={`${nextButton} flex items-center justify-center`}
              >
                Open {jobNo(dup.jobNo)}
              </Link>
              <button
                type="submit"
                name="anyway"
                value="1"
                disabled={pending}
                className="h-12 rounded-[14px] border border-border text-sm font-bold"
              >
                {pending ? "Sending…" : "Send another anyway"}
              </button>
            </div>
          ) : (
            <button type="submit" disabled={pending} className={nextButton}>
              {pending ? "Sending…" : "Send request"}
            </button>
          )}
          <span className="text-xs leading-snug text-text-3">
            Before you send: when the pro finishes, you have 48 hours to approve, ask one question or report a problem. If your
            Auto-approve setting is on and you don&apos;t answer, only the finished job is approved. Change it in Profile.
          </span>
          <span className="text-[13px] leading-snug text-text-2">
            {route === "take_bids"
              ? "Quotes show on this job's page as they come in. If no one quotes, you can switch to an open call or name a price."
              : total <= autoApproveLimitCents
                ? `This is under your ${formatCents(autoApproveLimitCents)} auto-approve limit, so it's paid (test money) and a pro can start right away.`
                : "You approve the scope and price, and pay, before any pro starts."}
          </span>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="text-sm font-bold text-text-2"
          >
            Back
          </button>
        </>
      )}
    </form>
  );
}
