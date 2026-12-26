import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { LimitStepper, PayButton } from "@/components/owner/JobButtons";
import { JobPhotos } from "@/components/owner/JobPhotos";
import { ReviewActions } from "@/components/owner/ReviewActions";
import { Section } from "@/components/owner/Section";
import { ViewAll } from "@/components/owner/ViewAll";
import { ThemeToggle } from "@/components/ThemeToggle";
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
  const active = jobs.filter(
    (j) => j.status === "accepted" || j.status === "checked_in" || j.status === "in_review",
  );
  const activeShown = active.slice(0, 3);
  const activePros = Object.fromEntries(
    await Promise.all(
      activeShown.map(async (j) => [j.id, await getProName(j.pro_id)] as const),
    ),
  );
  const photos = await getJobPhotos([...review, ...onHold].map((j) => j.id));
  const unitCount = properties.reduce(
    (n, p) => n + Math.max(p.units.length, 1),
    0,
  );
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

  const paidCard = (j: OwnerJob) => (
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
  );

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex flex-col gap-1">
        <h2 className="text-[24px] font-extrabold">
          {greeting}, <span className="text-accent">{firstName}</span>
        </h2>
        <span className="text-[13px] leading-snug text-text-2">
          Here&apos;s your property overview.
        </span>
      </div>
      <Link
        href="/owner/request"
        className="glow flex h-[50px] items-center justify-center gap-2 rounded-[14px] bg-accent text-[15px] font-extrabold text-bg"
      >
        + Request a repair
      </Link>

      {/* Payout and rent arrive with the rent work in Phase 5. */}
      <div className="grid grid-cols-2 gap-2.5">
        <StatCard
          label="NEXT PAYOUT"
          value="—"
          note="Shows once rent is connected"
          highlight
          wide
        />
        <StatCard
          label="RENT THIS MONTH"
          value="—"
          note="Shows once rent is connected"
        />
        <StatCard
          label="OCCUPANCY"
          value={plural(unitCount, "unit", "units")}
          note="Who is renting shows later"
        />
      </div>

      <Section
        title="Needs your approval"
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
        {pending.slice(0, 1).map((j) => (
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
        {pending.length === 0 && justPaid.slice(0, 1).map(paidCard)}
        <ViewAll count={Math.max(pending.length - 1, 0) + (pending.length > 0 ? justPaid.length : Math.max(justPaid.length - 1, 0))}>
        {pending.slice(1).map((j) => (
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
        {justPaid.slice(pending.length === 0 ? 1 : 0).map(paidCard)}
        </ViewAll>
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
        defaultOpen={review.length + onHold.length + rateable.length > 0}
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

      <div className="flex flex-col gap-2.5">
        <SectionHead title="Active requests" href="/owner/request" />
        {activeShown.length === 0 ? (
          <p className="px-1 text-[13px] text-text-2">No repairs in progress.</p>
        ) : (
          activeShown.map((j) => (
            <Link
              key={j.id}
              href={`/owner/request/${j.id}`}
              className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                    {j.title}
                    <RefNo value={jobNo(j.job_no)} />
                  </span>
                  <span className="text-xs text-text-2">
                    {place(j)}
                    {activePros[j.id] ? ` · ${activePros[j.id]}` : ""}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-bold text-accent">
                  {j.status === "in_review" ? "In review" : "In progress"}
                </span>
              </div>
              <Tracker
                step={j.status === "accepted" ? 1 : j.status === "checked_in" ? 2 : 3}
              />
            </Link>
          ))
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <SectionHead title="My properties" />
        {properties.length === 0 ? (
          <p className="px-1 text-[13px] text-text-2">No properties yet.</p>
        ) : (
          properties.slice(0, 3).map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-bold">{p.name}</span>
                <span className="text-xs text-text-2">
                  {[p.area, plural(Math.max(p.units.length, 1), "unit", "units")]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <span className="shrink-0 text-xs text-text-3">Rent status later</span>
            </div>
          ))
        )}
      </div>

      <Section
        title="Rent alerts"
        chip="None yet"
        summary="Rent alerts start when rent is connected"
        defaultOpen={false}
      >
        <p className="px-1 text-[13px] leading-snug text-text-2">
          Late rent and HBI&apos;s follow-ups will show here once rent is
          connected (Phase 5).
        </p>
      </Section>

      <Section
        title="Settings"
        chip={settings.plan === "premium" ? "Premium plan" : "Standard plan"}
        summary={`Auto-approve up to ${formatCents(settings.autoApproveLimitCents)}`}
        defaultOpen={false}
      >
        <LimitStepper cents={settings.autoApproveLimitCents} />
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-3.5 py-1">
          <span className="text-sm font-semibold">Light or dark mode</span>
          <ThemeToggle />
        </div>
        <SignOutButton />
      </Section>

      <div className="h-6" aria-hidden="true" />
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  highlight,
  wide,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
  wide?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-1 rounded-2xl border p-3.5 ${wide ? "col-span-2" : ""} ${
        highlight ? "border-accent bg-surface" : "border-border bg-surface"
      }`}
    >
      <span className="text-[11px] font-extrabold tracking-[1.2px] text-text-2">
        {label}
      </span>
      <span
        className={`text-[26px] leading-[1.05] font-extrabold ${highlight ? "text-accent" : ""}`}
      >
        {value}
      </span>
      <span className="text-xs text-text-2">{note}</span>
    </div>
  );
}

function SectionHead({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-base font-extrabold">{title}</span>
      {href && (
        <Link href={href} className="text-[13px] font-bold text-accent">
          View all ›
        </Link>
      )}
    </div>
  );
}

const trackerSteps = ["Accepted", "On site", "Review", "Done"];

/** Four-step progress line for a repair. step is how many dots are filled (1 to 4). */
function Tracker({ step }: { step: number }) {
  return (
    <div className="flex flex-col gap-1" aria-label={`Step ${step} of 4: ${trackerSteps[step - 1]}`}>
      <div className="flex items-center">
        {trackerSteps.map((label, i) => (
          <div key={label} className={`flex items-center ${i < 3 ? "flex-1" : ""}`}>
            <span
              className={`size-2.5 rounded-full border-2 ${i < step ? "border-accent bg-accent" : "border-text-3"}`}
            />
            {i < 3 && (
              <span className={`h-0.5 flex-1 ${i < step - 1 ? "bg-accent" : "bg-border"}`} />
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-text-2">
        {trackerSteps.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}
