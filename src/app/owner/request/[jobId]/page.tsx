import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { CancelButton, PayButton } from "@/components/owner/JobButtons";
import { JobPhotos } from "@/components/owner/JobPhotos";
import { QuotesCard } from "@/components/owner/QuotesCard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { ReviewActions } from "@/components/owner/ReviewActions";
import { cardClass } from "@/components/owner/styles";
import {
  cancelRule,
  issueLabel,
  routeLabel,
  statusLabel,
  tierLabel,
  trackerSteps,
} from "@/config/repairs";
import { formatCents, timeLeft } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import {
  getJobPhotos,
  getJobQuotes,
  getOwnerJob,
  getProName,
  getRepairPricing,
} from "@/lib/owner-data";

export default function Page({
  params,
  searchParams,
}: PageProps<"/owner/request/[jobId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Tracker params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Tracker({
  params,
  searchParams,
}: Pick<PageProps<"/owner/request/[jobId]">, "params" | "searchParams">) {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const { jobId } = await params;
  const { sent } = await searchParams;
  const job = await getOwnerJob(jobId);
  if (!job) notFound();
  const [proName, photos, pricing, asked, quotes] = await Promise.all([
    getProName(job.pro_id),
    getJobPhotos([job.id]),
    getRepairPricing(),
    (await createClient()).rpc("pro_request_status", { p_job: job.id }),
    job.route === "take_bids" ? getJobQuotes(job.id) : Promise.resolve([]),
  ]);
  const picked = quotes.find((q) => q.picked);
  const request = (
    (asked.data ?? []) as {
      pro_name: string;
      ends_at: string | null;
      live: boolean;
      ended_reason: string | null;
    }[]
  )[0];
  const place = [job.property?.name, job.unit?.label]
    .filter(Boolean)
    .join(" · ");
  const rule = cancelRule(job.status);
  const justSent = sent === "1";

  if (job.status === "awaiting_payment" && job.total_cents > 0 && !justSent) {
    return (
      <div className="flex flex-col gap-3.5 pt-2">
        <div className="flex items-center gap-3">
          <Link href="/owner" aria-label="Back to home" className="flex size-9 items-center justify-center rounded-full border border-border">
            <ArrowLeft aria-hidden size={18} />
          </Link>
          <h1 className="text-lg font-extrabold">Review &amp; Approve</h1>
        </div>

        <section className={`${cardClass} gap-2`}>
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex flex-wrap items-center gap-2 text-xl font-extrabold">
              {job.title}
              <RefNo value={jobNo(job.job_no)} />
            </h2>
          </div>
          <span className="text-[13px] text-text-2">{place}</span>
          <span className="self-start rounded-full bg-warn/20 px-2.5 py-1 text-[11px] font-extrabold text-warn">
            Approval needed
          </span>
        </section>

        <section className={`${cardClass} gap-1.5`}>
          <h3 className="text-[15px] font-extrabold">Service details</h3>
          <p className="text-[13px] leading-snug text-text-2">
            {issueLabel(job.issue)}
            {job.owner_note ? `. ${job.owner_note}` : ""}
          </p>
        </section>

        <section className={`${cardClass} gap-2 text-sm`}>
          <h3 className="text-[15px] font-extrabold">Cost breakdown</h3>
          <div className="flex justify-between">
            <span className="text-text-2">
              {picked ? `${picked.pro_name}'s quote` : proName ? `Professional (${proName})` : "Professional"}
            </span>
            <span className="font-semibold">{formatCents(job.pro_amount_cents)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-2">HBI service fee ({Number(job.fee_percent)}%)</span>
            <span className="font-semibold">{formatCents(job.fee_cents)}</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <span className="font-bold">Total owner charge</span>
            <span className="text-xl font-extrabold text-accent">{formatCents(job.total_cents)}</span>
          </div>
          <span className="text-xs text-text-3">Test money and a test fee rate for now.</span>
        </section>

        <section className={`${cardClass} gap-2 text-sm`}>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-text-2">
              <Clock aria-hidden size={16} />
              Timing you chose
            </span>
            <span className="font-semibold">{tierLabel(job.tier)}</span>
          </div>
        </section>

        <div className="flex flex-col gap-2.5">
          <PayButton jobId={job.id} totalCents={job.total_cents} />
          {rule !== "none" && (
            <CancelButton
              jobId={job.id}
              rule={rule}
              paid={!!job.paid_at}
              tripFeeCents={pricing.tripFeeCents}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      {justSent ? (
        <div className="flex flex-col items-center gap-2 pt-4 pb-1 text-center">
          <div className="flex size-[60px] items-center justify-center rounded-full bg-good">
            <Check aria-hidden size={30} strokeWidth={3} className="text-bg" />
          </div>
          <h2 className="text-xl font-extrabold">Request sent</h2>
          <span className="text-[13px] text-text-2">
            {issueLabel(job.issue)} · {place} · {tierLabel(job.tier)} ·{" "}
            {routeLabel(job.route)}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <h2 className="flex flex-wrap items-center gap-2 text-xl font-extrabold">
            {job.title}
            <RefNo value={jobNo(job.job_no)} />
          </h2>
          <span className="text-[13px] text-text-2">
            {place} · {tierLabel(job.tier)} · {routeLabel(job.route)}
          </span>
        </div>
      )}

      {request && (
        <div className={`${cardClass} gap-1 text-[13px]`}>
          <span className="font-bold">Requested: {request.pro_name}</span>
          <span
            className={`text-xs ${request.ended_reason ? "font-bold text-warn" : "text-text-2"}`}
          >
            {request.ended_reason === "declined"
              ? `${request.pro_name} couldn't take it, so it went to all fitting pros.`
              : request.ended_reason === "timed_out"
                ? `${request.pro_name} didn't answer in time, so it went to all fitting pros.`
                : request.live && request.ends_at
                  ? `It's with ${request.pro_name} first (${timeLeft(new Date(request.ends_at))}). Then it goes to all fitting pros.`
                  : request.live
                    ? `It goes to ${request.pro_name} first once you pay.`
                    : `You asked for ${request.pro_name}.`}
          </span>
        </div>
      )}

      <div className={`${cardClass} gap-3.5`}>
        <span className="text-xs font-extrabold tracking-[1.2px] text-text-2">
          {statusLabel[job.status].toUpperCase()}
        </span>
        {trackerSteps(job).map((s) => (
          <div key={s.label} className="flex items-center gap-3">
            <span
              aria-hidden
              className={`size-3.5 shrink-0 rounded-full border-2 border-text ${s.done ? "bg-good" : "bg-bg"}`}
            />
            <span className="flex flex-col gap-0.5">
              <span
                className={`text-sm font-semibold ${s.done ? "" : "text-text-2"}`}
              >
                {s.label}
                <span className="sr-only">
                  {s.done ? " (done)" : " (not yet)"}
                </span>
              </span>
              <span className="text-xs text-text-2">
                {s.label === "Pro accepted" && proName
                  ? `${proName} · ${s.note}`
                  : s.note}
              </span>
            </span>
          </div>
        ))}
      </div>

      {job.status === "quoting" && <AutoRefresh seconds={30} />}
      {job.status === "quoting" && (
        <QuotesCard
          jobId={job.id}
          quotes={quotes}
          closesAt={job.quotes_close_at}
          feePercent={Number(job.fee_percent)}
        />
      )}

      {job.total_cents > 0 ? (
        <div className={`${cardClass} text-sm`}>
          <div className="flex justify-between">
            <span className="text-text-2">
              {picked ? `${picked.pro_name}'s quote` : "Pro's price"}
            </span>
            <span className="font-semibold">
              {formatCents(job.pro_amount_cents)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-2">
              HBI fee ({Number(job.fee_percent)}%)
            </span>
            <span className="font-semibold">{formatCents(job.fee_cents)}</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <span className="font-bold">
              {job.paid_at ? "You paid (test money)" : "You pay"}
            </span>
            <span className="text-lg font-extrabold">
              {formatCents(job.total_cents)}
            </span>
          </div>
          {job.auto_approved && (
            <span className="text-xs text-text-2">
              Paid automatically: under your auto-approve limit.
            </span>
          )}
        </div>
      ) : null}

      {job.status === "awaiting_payment" && (
        <div className={cardClass}>
          <span className="text-[13px] text-text-2">
            Work starts after you pay.
          </span>
          <PayButton jobId={job.id} totalCents={job.total_cents} />
        </div>
      )}

      {job.status === "in_review" && job.review_deadline && (
        <div className={cardClass}>
          <span className="text-[15px] font-bold">Review the work</span>
          <JobPhotos photos={photos[job.id] ?? []} />
          <span className="text-[13px] font-bold text-accent">
            {timeLeft(new Date(job.review_deadline))}. No response counts as
            approval.
          </span>
          <ReviewActions jobId={job.id} />
        </div>
      )}

      {job.status === "disputed" && (
        <div className={cardClass}>
          <span className="text-sm font-bold text-warn">
            Payment is on hold while the pro fixes it. HBI makes the final call.
          </span>
          <JobPhotos photos={photos[job.id] ?? []} />
        </div>
      )}

      {rule !== "none" && (
        <CancelButton
          jobId={job.id}
          rule={rule}
          paid={!!job.paid_at}
          tripFeeCents={pricing.tripFeeCents}
        />
      )}

      <Link
        href="/owner/request"
        className="flex h-[50px] items-center justify-center rounded-[14px] border border-border text-[15px] font-bold"
      >
        Make another request
      </Link>
    </div>
  );
}
