import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { LimitStepper, PayButton } from "@/components/owner/JobButtons";
import { JobPhotos } from "@/components/owner/JobPhotos";
import { ReviewActions } from "@/components/owner/ReviewActions";
import { Section } from "@/components/owner/Section";
import { cardClass } from "@/components/owner/styles";
import { recentlyPaid, toRate } from "@/config/repairs";
import { RateProCard } from "@/components/owner/RateProCard";
import { createClient } from "@/lib/supabase/server";
import { formatCents, timeLeft } from "@/lib/money";
import {
  getProName,
  getJobPhotos,
  getOwnerJobs,
  getOwnerProperties,
  getOwnerSettings,
  type OwnerJob,
} from "@/lib/owner-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <OwnerHome />
    </Suspense>
  );
}

const place = (j: OwnerJob) =>
  [j.property?.name, j.unit?.label].filter(Boolean).join(" · ");
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Owner home (spec 3.3): greeting, swipe cards, then the NEEDS YOU sections. */
async function OwnerHome() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [jobs, properties, settings] = await Promise.all([
    getOwnerJobs(),
    getOwnerProperties(),
    getOwnerSettings(user.id),
  ]);

  const pending = jobs.filter((j) => j.status === "awaiting_payment");
  const justPaid = recentlyPaid(jobs);
  const review = jobs.filter((j) => j.status === "in_review");
  const onHold = jobs.filter((j) => j.status === "disputed");
  const rated = await (
    await createClient()
  )
    .from("pro_reviews")
    .select("job_id");
  const rateable = toRate(
    jobs,
    new Set((rated.data ?? []).map((r) => r.job_id as string)),
  );
  const proNames = Object.fromEntries(
    await Promise.all(
      rateable.map(async (j) => [j.id, await getProName(j.pro_id)] as const),
    ),
  );
  const photos = await getJobPhotos([...review, ...onHold].map((j) => j.id));
  const unitCount = properties.reduce(
    (n, p) => n + Math.max(p.units.length, 1),
    0,
  );
  const needs = pending.length + review.length;
  const firstName = user.fullName.split(" ")[0] || "there";
  const firstReview = review[0];
  const hour = Number(
    new Date().toLocaleString("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/New_York",
    }),
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-[22px] font-extrabold">
            {greeting}, <span className="text-accent">{firstName}</span>
          </h2>
          <span className="text-[13px] leading-snug text-text-2">
            {needs === 0
              ? "Nothing needs you today"
              : `${plural(needs, "thing needs", "things need")} you today`}
            {properties.length > 0 &&
              ` · ${properties.map((p) => p.name).join(", ")}`}
          </span>
        </div>
        <Link
          href="/owner/request"
          className="glow flex h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-accent px-3.5 text-xs font-extrabold text-bg"
        >
          + Request repair
        </Link>
      </div>

      {/* Swipe cards. Payout, rent and leases arrive with the rent work in Phase 5. */}
      <div className="-mx-5 flex shrink-0 snap-x snap-mandatory scroll-pl-5 gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
        <SwipeCard
          label="NEXT PAYOUT"
          value="—"
          note="Shows once rent is connected"
          highlight
        />
        <SwipeCard
          label="RENT THIS MONTH"
          value="—"
          note="Shows once rent is connected"
        />
        <SwipeCard
          label="OCCUPANCY"
          value={plural(unitCount, "unit", "units")}
          note="Who is renting shows later"
        />
        <SwipeCard
          label="COMING UP"
          value="—"
          note="Leases and walkthroughs show later"
        />
        <div className="w-2 shrink-0" />
      </div>

      <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">
        NEEDS YOU
      </span>

      <Section
        title="Pending approval"
        chip={
          pending.length
            ? `${pending.length} to approve`
            : justPaid.length
              ? "Paid"
              : "All set"
        }
        tone={pending.length ? "blue" : justPaid.length ? "green" : "neutral"}
        summary={
          pending.length
            ? `${pending[0].title} · ${formatCents(pending[0].total_cents)} needs your OK`
            : "Nothing waiting for payment"
        }
        defaultOpen
      >
        {pending.length + justPaid.length === 0 && (
          <p className="px-1 text-[13px] text-text-2">
            Nothing waiting for your OK.
          </p>
        )}
        {pending.map((j) => (
          <div key={j.id} className={`${cardClass} glow border-accent`}>
            <div className="flex justify-between gap-2.5">
              <Link
                href={`/owner/request/${j.id}`}
                className="flex flex-wrap items-center gap-2 text-[15px] font-bold"
              >
                Approve: {j.title}
                <RefNo value={jobNo(j.job_no)} />
              </Link>
              <span className="text-lg font-extrabold">
                {formatCents(j.total_cents)}
              </span>
            </div>
            <span className="text-[13px] leading-snug text-text-2">
              {place(j)}
              {j.owner_note ? ` · ${j.owner_note}` : ""}. Work starts after you
              pay.
            </span>
            <span className="text-xs text-text-2">
              Pro {formatCents(j.pro_amount_cents)} + HBI fee{" "}
              {formatCents(j.fee_cents)}
            </span>
            <PayButton jobId={j.id} totalCents={j.total_cents} />
            <span className="text-xs text-text-2">
              Canceling after the pro is on the way costs a trip fee.
            </span>
          </div>
        ))}
        {justPaid.map((j) => (
          <div key={j.id} className={cardClass}>
            <div className="flex justify-between gap-2.5">
              <Link
                href={`/owner/request/${j.id}`}
                className="flex flex-wrap items-center gap-2 text-[15px] font-bold"
              >
                {j.title}
                <RefNo value={jobNo(j.job_no)} />
              </Link>
              <span className="text-lg font-extrabold">
                {formatCents(j.total_cents)}
              </span>
            </div>
            <span className="text-sm font-bold leading-snug text-good-text">
              {j.auto_approved
                ? "Paid automatically (under your limit)."
                : "Paid."}{" "}
              A pro can start now.
            </span>
            <span className="text-xs text-text-2">
              Canceling after the pro is on the way costs a trip fee.
            </span>
          </div>
        ))}
      </Section>

      <Section
        title="Under review"
        chip={
          review.length
            ? `${review.length} to review`
            : onHold.length
              ? `${onHold.length} on hold`
              : "All set"
        }
        tone={review.length ? "blue" : onHold.length ? "amber" : "neutral"}
        summary={
          firstReview?.review_deadline
            ? `${firstReview.title} · ${timeLeft(new Date(firstReview.review_deadline))}`
            : onHold.length
              ? "Payment on hold while the pro fixes it"
              : rateable.length
                ? `Rate the pro on ${rateable.length} finished ${rateable.length === 1 ? "job" : "jobs"}`
                : "No finished work to review"
        }
        defaultOpen
      >
        {review.length + onHold.length === 0 && rateable.length === 0 && (
          <p className="px-1 text-[13px] text-text-2">
            No finished work to review.
          </p>
        )}
        {review.map((j) => (
          <div key={j.id} className={cardClass}>
            <div className="flex justify-between gap-2.5">
              <Link
                href={`/owner/request/${j.id}`}
                className="flex flex-wrap items-center gap-2 text-[15px] font-bold"
              >
                Review: {j.title}
                <RefNo value={jobNo(j.job_no)} />
              </Link>
              <span className="text-lg font-extrabold">
                {formatCents(j.total_cents)}
              </span>
            </div>
            <span className="text-[13px] leading-snug text-text-2">
              {place(j)} · Before and after photos attached.
            </span>
            <JobPhotos photos={photos[j.id] ?? []} />
            {j.review_deadline && (
              <span className="text-[13px] font-bold text-accent">
                {timeLeft(new Date(j.review_deadline))}. No response counts as
                approval.
              </span>
            )}
            <ReviewActions jobId={j.id} />
          </div>
        ))}
        {onHold.map((j) => (
          <div key={j.id} className={cardClass}>
            <div className="flex justify-between gap-2.5">
              <Link
                href={`/owner/request/${j.id}`}
                className="flex flex-wrap items-center gap-2 text-[15px] font-bold"
              >
                {j.title}
                <RefNo value={jobNo(j.job_no)} />
              </Link>
              <span className="text-lg font-extrabold">
                {formatCents(j.total_cents)}
              </span>
            </div>
            <span className="text-sm font-bold leading-snug text-warn">
              Payment on hold while the pro fixes it. HBI makes the final call.
            </span>
          </div>
        ))}
        {rateable.map((j) => (
          <RateProCard
            key={j.id}
            jobId={j.id}
            title={j.title}
            proName={proNames[j.id] ?? null}
          />
        ))}
      </Section>

      <Section
        title="Rent alerts"
        chip="None yet"
        summary="Rent alerts start when rent is connected"
        defaultOpen
      >
        <p className="px-1 text-[13px] leading-snug text-text-2">
          Late rent and HBI&apos;s follow-ups will show here once rent is
          connected (Phase 5).
        </p>
      </Section>

      <Section
        title="My properties"
        chip={plural(unitCount, "unit", "units")}
        summary={plural(properties.length, "property", "properties")}
        defaultOpen={false}
      >
        {properties.map((p) => (
          <div
            key={p.id}
            className="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-4"
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-base font-bold">{p.name}</span>
              {p.area && (
                <span className="text-[13px] text-text-2">{p.area}</span>
              )}
            </div>
            {p.units.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-2.5 border-t border-border pt-2.5"
              >
                <span className="text-sm font-semibold">{u.label}</span>
                <span className="text-xs text-text-2">Rent status later</span>
              </div>
            ))}
          </div>
        ))}
      </Section>

      <Section
        title="Settings"
        chip={formatCents(settings.autoApproveLimitCents)}
        summary={`Auto-approve up to ${formatCents(settings.autoApproveLimitCents)}`}
        defaultOpen={false}
      >
        <LimitStepper cents={settings.autoApproveLimitCents} />
        <SignOutButton />
      </Section>

      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}

function SwipeCard({
  label,
  value,
  note,
  highlight,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex h-[150px] w-[250px] shrink-0 snap-start flex-col justify-between rounded-[22px] p-[18px] ${
        highlight ? "bg-accent text-bg" : "border border-border bg-surface"
      }`}
    >
      <span
        className={`text-[11px] font-extrabold tracking-[1.2px] ${highlight ? "opacity-75" : "text-text-2"}`}
      >
        {label}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[34px] leading-[1.05] font-extrabold">
          {value}
        </span>
        <span
          className={`text-xs font-bold ${highlight ? "opacity-75" : "text-text-2"}`}
        >
          {note}
        </span>
      </span>
    </div>
  );
}
