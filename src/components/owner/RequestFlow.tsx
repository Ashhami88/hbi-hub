"use client";

import { jobNo } from "@/config/refs";
import { useActionState, useState, type ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  Droplet,
  Flame,
  Home,
  Lock,
  MapPin,
  Siren,
  Sparkles,
  WashingMachine,
  Wrench,
  Zap,
} from "lucide-react";
import { requestRepair, type ActionState } from "@/app/owner/actions";
import {
  issueLabel,
  namedPrice,
  routeLabel,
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

type Icon = ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;

/** Icon and the two-line label shown on each issue card. */
const issueLook: Record<RepairIssue, { icon: Icon; label: string }> = {
  leak: { icon: Droplet, label: "Plumbing / Leak" },
  no_heat: { icon: Flame, label: "Heating / No heat" },
  electrical: { icon: Zap, label: "Electrical" },
  lock: { icon: Lock, label: "Lock / Security" },
  appliance: { icon: WashingMachine, label: "Appliance" },
  other: { icon: Wrench, label: "Other" },
};
const issueOrder: RepairIssue[] = ["leak", "no_heat", "electrical", "lock", "appliance", "other"];

const tierIcon: Record<TimingTier, Icon> = { urgent: Siren, standard: CalendarDays, premium: Crown };

const pickCard = (on: boolean) =>
  on
    ? "border-accent bg-accent/10 text-text shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_35%,transparent)]"
    : "border-border bg-surface text-text";
const nextButton =
  "glow flex h-[54px] items-center justify-center gap-2 rounded-[14px] bg-accent text-base font-extrabold text-bg disabled:opacity-50";

const STEPS = ["Describe", "Details", "Submit"];

/** Three-step bar: Describe, Details, Submit. */
function Stepper({ step }: { step: number }) {
  return (
    <ol aria-label="Progress" className="flex items-center gap-2">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = step > n;
        const now = step === n;
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none">
            <span
              aria-current={now ? "step" : undefined}
              className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-extrabold ${
                now || done ? "border-accent bg-accent text-bg" : "border-border text-text-2"
              }`}
            >
              {done ? <Check aria-hidden size={16} /> : n}
            </span>
            <span className={`text-[13px] font-bold ${now ? "text-accent" : "text-text-2"}`}>{s}</span>
            {n < STEPS.length && <span aria-hidden className="h-px min-w-3 flex-1 bg-border" />}
          </li>
        );
      })}
    </ol>
  );
}

function SectionNumber({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-extrabold text-bg">
        {n}
      </span>
      <h2 className="text-base font-extrabold">{title}</h2>
    </div>
  );
}

function Selected() {
  return (
    <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-accent text-bg">
      <Check aria-hidden size={12} />
    </span>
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
  const [step, setStepState] = useState(1);
  const setStep = (n: number) => {
    setStepState(n);
    window.scrollTo({ top: 0 });
  };
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? "");
  const property = properties.find((p) => p.id === propertyId) ?? properties[0];
  const [unitPick, setUnitPick] = useState("");
  // Unit 1 is the default; a property with no units has no unit to pick.
  const unitId = property?.units.some((u) => u.id === unitPick) ? unitPick : (property?.units[0]?.id ?? "");
  const unit = property?.units.find((u) => u.id === unitId);
  const place = property ? `${property.id}:${unitId}` : "";
  const [issue, setIssue] = useState<RepairIssue>("leak");
  const [tier, setTier] = useState<TimingTier>("standard");
  const [route, setRoute] = useState<JobRoute>("open_call");
  const [price, setPrice] = useState(namedPrice.start);
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState<ActionState, FormData>(requestRepair, {});
  const dup =
    state.duplicate?.place === place && state.duplicate?.issue === issue ? state.duplicate : null;

  if (!property) {
    return (
      <p className="pt-4 text-sm text-text-2">
        You don&apos;t have a property set up yet. HBI adds your properties for you.
      </p>
    );
  }

  const placeLabel = unit ? `${property.name} · ${unit.label}` : property.name;
  const proCents = route === "name_price" ? price : prices[issue];
  const fee = feeCents(proCents ?? 0, feePercent);
  const total = (proCents ?? 0) + fee;
  const IssueIcon = issueLook[issue].icon;

  return (
    <form action={action} className="flex flex-col gap-4 pt-1">
      <input type="hidden" name="place" value={place} />
      <input type="hidden" name="issue" value={issue} />
      <input type="hidden" name="tier" value={tier} />
      <input type="hidden" name="route" value={route} />
      <input type="hidden" name="price" value={price} />
      <input type="hidden" name="note" value={note} />
      {requestedPro && <input type="hidden" name="pro" value={requestedPro.id} />}

      <Stepper step={step} />

      {requestedPro && (
        <div className="flex flex-col gap-1 rounded-2xl border border-accent bg-surface p-3.5">
          <span className="text-[13px] font-bold">Sending to {requestedPro.name} first</span>
          <span className="text-xs text-text-2">
            They get it first: 2 hours for Urgent, 12 hours otherwise, after you pay. If they pass or
            don&apos;t answer, it goes to all fitting pros.
          </span>
          <Link href="/owner/request" className="self-start text-xs font-semibold text-text-2 underline">
            Send to all pros instead
          </Link>
        </div>
      )}

      {step === 1 && (
        <>
          <div className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-accent/60 bg-surface text-accent">
              <Wrench aria-hidden size={28} />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">STEP 1 OF 3</span>
              <h1 className="text-xl font-extrabold leading-tight">Create a Repair Request</h1>
              <span className="text-[13px] text-text-2">Tell us what&apos;s going on.</span>
            </div>
          </div>

          <SectionNumber n={1} title="Select property & unit" />
          <label className="relative flex items-center gap-3 rounded-2xl border border-border bg-surface p-2.5">
            {property.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={property.photo_url} alt="" className="size-14 shrink-0 rounded-xl border border-accent/40 object-cover" />
            ) : (
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-accent">
                <Home aria-hidden size={24} />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[15px] font-extrabold">{property.name}</span>
              <span className="flex items-center gap-1 truncate text-xs text-text-2">
                <MapPin aria-hidden size={12} className="shrink-0" />
                {property.area || property.address}
              </span>
            </span>
            <ChevronDown aria-hidden size={18} className="shrink-0 text-text-2" />
            <select
              aria-label="Property"
              value={property.id}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setUnitPick("");
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          {property.units.length > 0 && (
            <div role="radiogroup" aria-label="Unit" className="grid grid-cols-2 gap-2">
              {property.units.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  role="radio"
                  aria-checked={unitId === u.id}
                  onClick={() => setUnitPick(u.id)}
                  className={`relative flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold ${pickCard(unitId === u.id)}`}
                >
                  <Home aria-hidden size={18} className={unitId === u.id ? "text-accent" : "text-text-2"} />
                  {u.label}
                  {unitId === u.id && <Selected />}
                </button>
              ))}
              {property.units.length > 1 && (
                <button
                  type="button"
                  disabled
                  aria-label="Both units, coming soon"
                  className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 text-sm font-bold text-text-3"
                >
                  <Home aria-hidden size={18} />
                  Both Units
                  <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-extrabold tracking-wide">
                    COMING SOON
                  </span>
                </button>
              )}
            </div>
          )}

          <SectionNumber n={2} title="What's the issue?" />
          <div role="radiogroup" aria-label="Issue" className="grid grid-cols-3 gap-2">
            {issueOrder.map((id) => {
              const { icon: Ico, label } = issueLook[id];
              const on = issue === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setIssue(id)}
                  className={`relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center ${pickCard(on)}`}
                >
                  <Ico aria-hidden size={28} className={on ? "text-accent" : "text-text-2"} />
                  <span className="text-xs font-bold leading-tight">{label}</span>
                  {on && <Selected />}
                </button>
              );
            })}
          </div>

          <SectionNumber n={3} title="Urgency" />
          <div role="radiogroup" aria-label="Urgency" className="flex flex-col gap-2">
            {tiers.map((t) => {
              const locked = t.premiumOnly && plan !== "premium";
              const on = tier === t.id;
              const Ico = tierIcon[t.id];
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={locked}
                  onClick={() => setTier(t.id)}
                  className={`relative flex items-center gap-3 rounded-2xl border p-3.5 text-left disabled:opacity-45 ${pickCard(on)}`}
                >
                  <Ico
                    aria-hidden
                    size={26}
                    className={t.id === "urgent" ? "shrink-0 text-red-600" : on ? "shrink-0 text-accent" : "shrink-0 text-text-2"}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-bold">{t.label}</span>
                    <span className="text-xs text-text-2">{locked ? "Needs the Premium plan." : t.note}</span>
                  </span>
                  {on && <Selected />}
                </button>
              );
            })}
          </div>

          <button type="button" onClick={() => setStep(2)} className={nextButton}>
            Next: Add details <ArrowRight aria-hidden size={18} />
          </button>

          <div
            role="note"
            className="flex items-center gap-3 rounded-2xl border border-accent/50 bg-surface p-3.5"
          >
            <Sparkles aria-hidden size={24} className="shrink-0 text-accent" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-extrabold text-accent">
                Need help? <span className="text-[11px] font-bold tracking-wide text-text-2">COMING SOON</span>
              </span>
              <span className="text-xs leading-snug text-text-2">
                Price checks and recommended pros. We only show prices that come from a real source.
              </span>
            </span>
          </div>

        </>
      )}

      {step === 2 && (
        <>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">STEP 2 OF 3</span>
            <h1 className="text-xl font-extrabold">Add details</h1>
            <span className="flex items-center gap-1.5 text-[13px] text-text-2">
              <IssueIcon aria-hidden size={14} className="text-accent" />
              {issueLabel(issue)} · {placeLabel} · {tierLabel(tier)}
            </span>
          </div>

          <SectionNumber n={1} title="Who does it?" />
          <div role="radiogroup" aria-label="Who does it" className="grid grid-cols-3 gap-2">
            {routes
              .filter((r) => !(requestedPro && r.id === "take_bids"))
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={route === r.id}
                  onClick={() => setRoute(r.id)}
                  className={`min-h-[46px] rounded-xl border px-1 text-sm font-bold ${pickCard(route === r.id)}`}
                >
                  {r.label}
                </button>
              ))}
          </div>
          {route === "take_bids" ? (
            <div className="rounded-[14px] border border-border bg-surface p-3.5 text-[13px] leading-normal text-text-2">
              Pros in the HBI network send you their price. Quotes stay open {quoteHours} hours. You see each
              pro&apos;s name, rating and checks, pick one, then approve and pay. Nothing is paid until you pick.
            </div>
          ) : route === "open_call" ? (
            <div className="rounded-[14px] border border-border bg-surface p-3.5 text-[13px] leading-normal text-text-2">
              The job goes out to every on-call pro in the HBI network nearby. The first licensed pro to accept
              takes it, at HBI&apos;s standard rate.
            </div>
          ) : (
            <>
              <span className="text-[13px] text-text-2">
                Set what you want to pay. The network is wide, so someone takes it.
              </span>
              <div className="flex items-center justify-between rounded-[14px] border border-border bg-surface p-2">
                <button
                  type="button"
                  aria-label="Lower price by 10 dollars"
                  disabled={price <= namedPrice.min}
                  onClick={() => setPrice(Math.max(namedPrice.min, price - namedPrice.step))}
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

          <SectionNumber n={2} title="Anything the pro should know?" />
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            <span className="sr-only">Note for the pro (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Optional. Where it is, what you see, how to get in."
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm font-normal"
            />
          </label>

          <button type="button" onClick={() => setStep(3)} className={nextButton}>
            Next: Review and submit <ArrowRight aria-hidden size={18} />
          </button>
          <button type="button" onClick={() => setStep(1)} className="text-sm font-bold text-text-2">
            Back
          </button>
        </>
      )}

      {step === 3 && (
        <>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">STEP 3 OF 3</span>
            <h1 className="text-xl font-extrabold">Review and submit</h1>
          </div>

          <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-3.5 text-sm">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-accent/40 text-accent">
                <IssueIcon aria-hidden size={22} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-extrabold">{issueLabel(issue)}</span>
                <span className="truncate text-xs text-text-2">{placeLabel}</span>
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <span className="text-text-2">Urgency</span>
              <span className="font-semibold">{tierLabel(tier)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-2">Who does it</span>
              <span className="font-semibold">{routeLabel(route)}</span>
            </div>
            {note.trim() && (
              <div className="flex flex-col gap-0.5">
                <span className="text-text-2">Note for the pro</span>
                <span className="text-[13px]">{note.trim()}</span>
              </div>
            )}
          </div>

          {route !== "take_bids" && (
            <div className="flex flex-col gap-2 rounded-[14px] border border-border bg-surface p-3.5 text-sm">
              <div className="flex justify-between">
                <span className="text-text-2">
                  {route === "name_price" ? "Your price for the pro" : "Pro's rate (sample)"}
                </span>
                <span className="font-semibold">{formatCents(proCents ?? 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-2">
                  HBI fee ({feePercent}%) <span className="text-[10px] font-extrabold tracking-wide">TEST VALUE</span>
                </span>
                <span className="font-semibold">{formatCents(fee)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border pt-2">
                <span className="font-bold">You pay</span>
                <span className="text-xl font-extrabold">{formatCents(total)}</span>
              </div>
            </div>
          )}

          {state.error && (
            <p role="alert" className="text-[13px] font-semibold text-warn">
              {state.error}
            </p>
          )}
          {dup ? (
            <div role="alert" className="flex flex-col gap-2.5 rounded-2xl border border-warn bg-surface p-4">
              <span className="text-[15px] font-bold text-warn">Already open</span>
              <span className="text-[13px] leading-snug text-text-2">
                Job {jobNo(dup.jobNo)} is already open for this place and problem (
                {statusLabel[dup.status].toLowerCase()}). The same number means the same job.
              </span>
              <Link href={`/owner/request/${dup.jobId}`} className={nextButton}>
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
            Before you send: when the pro finishes, you have 48 hours to approve, ask one question or report a
            problem. If your Auto-approve setting is on and you don&apos;t answer, only the finished job is
            approved. Change it in Profile.
          </span>
          <span className="text-[13px] leading-snug text-text-2">
            {route === "take_bids"
              ? "Quotes show on this job's page as they come in. If no one quotes, you can switch to an open call or name a price."
              : total <= autoApproveLimitCents
                ? `This is under your ${formatCents(autoApproveLimitCents)} auto-approve limit, so it's paid (test money) and a pro can start right away.`
                : "You approve the scope and price, and pay, before any pro starts."}
          </span>
          <button type="button" onClick={() => setStep(2)} className="text-sm font-bold text-text-2">
            Back
          </button>
        </>
      )}
    </form>
  );
}
