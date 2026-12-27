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
import { AskQuestion } from "@/components/owner/AskQuestion";
import { JobConversation } from "@/components/jobs/JobConversation";
import { LiveDot, ProCardView, StageTracker, Timeline, laneStyle, timelineOf } from "@/components/owner/RequestParts";
import { attention } from "@/lib/requests";
import {
  cancelRule,
  issueLabel,
  tierLabel,
  when,
} from "@/config/repairs";
import { formatCents, timeLeft } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import {
  getJobPhotos,
  getJobQuotes,
  getOwnerJob,
  getProCard,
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

  const settings = await (await createClient()).from("app_settings").select("problem_window_days").eq("id", 1).maybeSingle();
  const windowDays = Number(settings.data?.problem_window_days ?? 7);
  const now = new Date();
  const inWindow =
    job.status === "approved" &&
    !!job.reviewed_at &&
    now.getTime() - new Date(job.reviewed_at).getTime() < windowDays * 86_400_000;
  const proCard = job.pro_id ? await getProCard(job.pro_id) : null;
  const before = (photos[job.id] ?? []).filter((p) => p.kind === "before");
  const after = (photos[job.id] ?? []).filter((p) => p.kind === "after");
  const a = attention({ ...job, proName: proCard?.name ?? proName });
  const ls = laneStyle[a.lane];
  const autoOn = job.review_auto_approve !== false;
  const live = ["quoting", "open", "accepted", "checked_in", "in_review"].includes(job.status);
  const canMessage =
    !!job.pro_id || job.status === "in_review" || job.status === "disputed" || job.status === "approved";

  return (
    <div className="flex flex-col gap-4 pt-2">
      {live && <AutoRefresh seconds={30} />}
      <Link href="/owner/requests" className="flex items-center gap-1 text-[13px] font-bold text-accent">
        <ArrowLeft aria-hidden size={16} /> Command center
      </Link>

      {justSent ? (
        <div className="flex flex-col items-center gap-2 pt-1 pb-1 text-center">
          <div className="flex size-[60px] items-center justify-center rounded-full bg-good">
            <Check aria-hidden size={30} strokeWidth={3} className="text-bg" />
          </div>
          <h2 className="text-xl font-extrabold">Request sent</h2>
          <span className="text-[13px] text-text-2">We&apos;ll tell you the moment a professional accepts.</span>
        </div>
      ) : null}

      <section className={`flex flex-col gap-2 rounded-2xl border bg-surface p-4 ${ls.ring}`}>
        <div className="flex items-start justify-between gap-3">
          <h1 className="flex flex-wrap items-center gap-2 text-[22px] leading-tight font-extrabold">
            {job.title}
            <RefNo value={jobNo(job.job_no)} />
          </h1>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${ls.chip}`}>{ls.label}</span>
        </div>
        <span className="text-[13px] text-text-2">
          {place} · {issueLabel(job.issue)} · {tierLabel(job.tier)}
        </span>
        <span className="flex items-center gap-2 text-[14px] font-bold">
          {a.lane === "live" && <LiveDot />}
          {a.headline}
        </span>
        <span className="text-[12px] leading-snug text-text-2">{a.sub}</span>
        {job.owner_note ? <span className="text-[12px] leading-snug text-text-2">Your note: {job.owner_note}</span> : null}
      </section>

      {request && (
        <div className={`${cardClass} gap-1 text-[13px]`}>
          <span className="font-bold">Requested: {request.pro_name}</span>
          <span className={`text-xs ${request.ended_reason ? "font-bold text-warn" : "text-text-2"}`}>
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

      {job.status === "in_review" && job.review_deadline && (
        <section className="flex flex-col gap-3 rounded-2xl border border-accent/70 bg-accent/10 p-4">
          <span className="text-[16px] font-extrabold">Your approval is needed</span>
          <span className="flex items-center gap-1.5 text-[13px] font-bold text-accent">
            <Clock aria-hidden size={14} /> {timeLeft(new Date(job.review_deadline))} · by {when(job.review_deadline)}
          </span>
          <p className="text-[12px] leading-snug text-text-2">
            {/* ATTORNEY: wording of automatic approval needs legal sign-off before launch. */}
            {autoOn
              ? "Check the photos below. If you do nothing, the finished job is approved automatically at the deadline. That never approves extra work or extra charges, and you can still report a problem afterward."
              : "Check the photos below. Your auto-approve is off for this job, so payment stays held until you act. HBI may follow up if it sits."}
          </p>
          <ReviewActions jobId={job.id} />
          {!job.clarification_asked_at && <AskQuestion jobId={job.id} />}
          {job.clarification_asked_at && (
            <span className="text-[12px] text-text-2">You asked a question. Replies appear in Messages below.</span>
          )}
        </section>
      )}

      {job.status === "disputed" && (
        <section className="flex flex-col gap-1.5 rounded-2xl border border-warn/60 bg-warn/10 p-4">
          <span className="text-[15px] font-extrabold text-warn">On hold</span>
          <span className="text-[13px] leading-snug text-text-2">
            Payment is held while the pro fixes it. HBI makes the final call and will message you.
          </span>
        </section>
      )}

      {job.status === "awaiting_payment" && (
        <section className={`${cardClass}`}>
          <span className="text-[13px] text-text-2">Work starts after you approve the cost.</span>
          <PayButton jobId={job.id} totalCents={job.total_cents} />
        </section>
      )}

      {job.status === "quoting" && (
        <QuotesCard jobId={job.id} quotes={quotes} closesAt={job.quotes_close_at} feePercent={Number(job.fee_percent)} />
      )}

      {proCard && <ProCardView pro={proCard} />}

      <section className={`${cardClass} gap-3`}>
        <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">PROGRESS</h2>
        <StageTracker job={job} />
      </section>

      <section className={`${cardClass} gap-3`}>
        <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">PHOTOS</h2>
        {before.length + after.length === 0 ? (
          <span className="text-[13px] leading-snug text-text-2">
            Before and after photos show up here as soon as the pro sends them. You&apos;ll get a notice.
          </span>
        ) : (
          <>
            {before.length > 0 && <JobPhotos photos={before} />}
            {after.length > 0 && <JobPhotos photos={after} />}
            <span className="text-[11px] text-text-3">Photo links expire after an hour; reload to refresh them.</span>
          </>
        )}
      </section>

      {canMessage && (
        <JobConversation
          jobId={job.id}
          channel="owner"
          title="Messages with your pro and HBI"
          who="you, this job's assigned pro and HBI Operations/Admin"
          startOpen={job.status === "in_review" && !!job.clarification_asked_at}
        />
      )}

      {job.total_cents > 0 && (
        <section className={`${cardClass} gap-2 text-sm`}>
          <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">COST</h2>
          <div className="flex justify-between">
            <span className="text-text-2">{picked ? `${picked.pro_name}'s quote` : "Pro's agreed price"}</span>
            <span className="font-semibold">{formatCents(job.pro_amount_cents)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-2">HBI service fee ({Number(job.fee_percent)}%) <span className="rounded bg-warn/20 px-1.5 py-0.5 text-[10px] font-extrabold text-warn">TEST VALUE</span></span>
            <span className="font-semibold">{formatCents(job.fee_cents)}</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <span className="font-bold">{job.paid_at ? "You paid (test money)" : "You pay"}</span>
            <span className="text-xl font-extrabold text-accent">{formatCents(job.total_cents)}</span>
          </div>
          <span className="text-xs leading-snug text-text-3">
            The pro receives the full agreed price. The fee is paid by you. {job.auto_approved ? "Paid automatically: under your auto-approve limit." : ""}
          </span>
        </section>
      )}

      <section className={`${cardClass} gap-3`}>
        <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">HISTORY</h2>
        <Timeline items={timelineOf(job)} />
      </section>

      {inWindow && (
        <section className={`${cardClass} gap-2`}>
          <span className="text-[14px] font-extrabold">Something not right?</span>
          <span className="text-[12px] leading-snug text-text-2">
            You can report a problem for {windowDays} days after approval (test value). HBI reviews it; no money moves automatically after payout.
          </span>
          <ReviewActions jobId={job.id} reportOnly />
        </section>
      )}

      {rule !== "none" && (
        <CancelButton jobId={job.id} rule={rule} paid={!!job.paid_at} tripFeeCents={pricing.tripFeeCents} />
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
