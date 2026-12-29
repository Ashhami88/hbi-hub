import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import Link from "next/link";
import { Loading, guardSide } from "@/components/SideGuard";
import { PayButton } from "@/components/owner/JobButtons";
import { JobPhotos } from "@/components/owner/JobPhotos";
import { HbiBanner } from "@/components/owner/HbiBanner";
import { ReviewActions } from "@/components/owner/ReviewActions";
import { Section } from "@/components/owner/Section";
import { ViewAll } from "@/components/owner/ViewAll";
import {
  InsightsBanner,
  PropertyCarousel,
  PulseRing,
  RequestButton,
  StatStrip,
} from "@/components/owner/HomeTop";
import { cardClass } from "@/components/owner/styles";
import { DesktopTiles, MyTicketsPanel } from "@/components/owner/OwnerDesktop";
import { buildOwnerTickets, ownerTicketCounts } from "@/lib/owner-tickets";
import { recentlyPaid, toRate } from "@/config/repairs";
import { RateProCard } from "@/components/owner/RateProCard";
import { createClient } from "@/lib/supabase/server";
import { leasesEnding, propertyStats } from "@/lib/portfolio";
import { formatCents, timeLeft } from "@/lib/money";
import {
  getProName,
  getJobPhotos,
  getOwnerJobs,
  getOwnerResidents,
  getOwnerProperties,
  getOwnerTenantReports,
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
/** Owner home (spec 3.3): greeting, swipe cards, then the NEEDS YOU sections. */
async function OwnerHome() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [jobs, properties, residents, tenantReports] = await Promise.all([
    getOwnerJobs(),
    getOwnerProperties(),
    getOwnerResidents(),
    getOwnerTenantReports(),
  ]);
  const tickets = buildOwnerTickets(jobs, tenantReports);
  const ticketCounts = ownerTicketCounts(tickets);
  const stats = properties.map((p) => propertyStats(p.units.map((u) => u.id), residents));
  const totalRent = stats.reduce((n, x) => n + x.rentCents, 0);
  const rentKnown = stats.some((x) => x.occupied > 0);
  const endingSoon = leasesEnding(residents).length;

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
    <div className="flex flex-col gap-3.5 pt-1 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-x-5">
      {/* Left column. On phones this is the whole page, in the same order as before. */}
      <div className="flex min-w-0 flex-col gap-3.5">
      <div className="flex flex-col gap-1">
        <span aria-hidden className="mb-1 h-[3px] w-10 rounded-full bg-accent" />
        <h2 className="text-[26px] leading-tight font-extrabold">
          {greeting}, <span className="text-accent">{firstName}.</span>
        </h2>
        <span className="text-[13px] leading-snug text-text-2">
          Here&apos;s your property overview.
        </span>
      </div>
      <RequestButton />
      <div className="lg:hidden">
        <PulseRing jobs={jobs} />
      </div>
      <div className="lg:hidden">
        <StatStrip
          properties={properties.length}
          units={unitCount}
          rent={rentKnown ? formatCents(totalRent) : "—"}
          events={rentKnown ? String(endingSoon) : "—"}
        />
      </div>
      <DesktopTiles
        openTickets={ticketCounts.open}
        inProgress={jobs.filter((j) => j.status === "accepted" || j.status === "checked_in").length}
        events={rentKnown ? String(endingSoon) : "—"}
        needsApproval={pending.length}
      />
      <PropertyCarousel
        properties={properties.map((p, i) => ({
          ...p,
          occupied: stats[i].occupied,
          occupancyPct: stats[i].occupancyPct,
          rent: stats[i].occupied > 0 ? formatCents(stats[i].rentCents) : "—",
          openRepairs: jobs.filter((j) => j.property?.id === p.id && ["quoting", "awaiting_payment", "open", "accepted", "checked_in", "in_review", "disputed"].includes(j.status)).length,
        }))}
      />
      <InsightsBanner jobs={jobs} leaseEnds={endingSoon} />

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

      <HbiBanner />
      <div className="h-6" aria-hidden="true" />
      </div>
      {/* Right column, computers only. */}
      <aside className="sticky top-6 hidden min-w-0 flex-col gap-3.5 lg:flex">
        <MyTicketsPanel tickets={tickets} />
        <PulseRing jobs={jobs} />
      </aside>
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
