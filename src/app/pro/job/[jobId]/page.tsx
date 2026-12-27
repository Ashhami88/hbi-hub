import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { CheckInButton, CheckedIn } from "@/components/pro/JobSteps";
import { earnedThisWeek, tierDeadline } from "@/config/repairs";
import { getJobPhotos, latestByKind } from "@/lib/job-photos";
import { formatCents, timeLeft } from "@/lib/money";
import { getMyJobs, getProJob } from "@/lib/pro-data";
import { OnMyWay } from "@/components/pro/OnMyWay";
import { navigateUrl } from "@/lib/maps-url";
import { brand } from "@/config/brand";
import { JobConversation } from "@/components/jobs/JobConversation";
import { createClient } from "@/lib/supabase/server";

export default function Page({ params }: PageProps<"/pro/job/[jobId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <JobSafe params={params} />
    </Suspense>
  );
}

const field = "flex flex-col gap-[3px]";
const fieldLabel = "text-xs text-text-2";

/** Temporary: shows the real reason instead of a blank crash page, so it can be fixed. */
async function JobSafe({ params }: Pick<PageProps<"/pro/job/[jobId]">, "params">) {
  try {
    return await Job({ params });
  } catch (e) {
    const digest = (e as { digest?: string })?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_")) throw e;
    console.error("pro job page failed", e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : "Unknown error";
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-warn bg-surface p-4 text-sm">
        <span className="font-extrabold">This job could not open</span>
        <span className="text-text-2">Please send this line to HBI:</span>
        <code className="break-words text-xs">{msg}</code>
        <Link href="/pro/active" className="pt-1 font-bold text-accent">‹ Back to Active jobs</Link>
      </div>
    );
  }
}

async function Job({ params }: Pick<PageProps<"/pro/job/[jobId]">, "params">) {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const { jobId } = await params;
  const job = await getProJob(jobId);
  if (!job) notFound();

  if (job.status === "accepted" || job.status === "checked_in") {
    const [photoMap, trip] = await Promise.all([
      getJobPhotos([job.job_id]),
      (await createClient())
        .from("jobs")
        .select("on_my_way_at")
        .eq("id", job.job_id)
        .maybeSingle<{ on_my_way_at: string | null }>(),
    ]);
    const photos = latestByKind(photoMap[job.job_id]);
    const place = [
      job.address,
      job.unit_label ? `Unit ${job.unit_label.replace(/^Unit\s*/i, "")}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    return (
      <div className="flex flex-col gap-3.5 pt-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-good-text">
            ACCEPTED · STEP 1 OF 3 · PAYMENT SECURED
          </span>
          <span className="text-xl font-extrabold">{job.title}</span>
        </div>
        <div className="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-[18px]">
          <div className={field}>
            <span className={fieldLabel}>Address</span>
            <span className="text-[15px] font-semibold">{place}</span>
            <span className={fieldLabel}>{job.area}</span>
          </div>
          <div className={field}>
            <span className={fieldLabel}>Service window</span>
            <span className="text-[15px] font-semibold">
              {tierDeadline[job.tier]}
            </span>
          </div>
          <div className={field}>
            <span className={fieldLabel}>You earn</span>
            <span className="text-[15px] font-semibold">
              {formatCents(job.pro_amount_cents)}
            </span>
          </div>
          {job.owner_note && (
            <div className={field}>
              <span className={fieldLabel}>Owner note</span>
              <span className="text-sm leading-snug">
                &ldquo;{job.owner_note}&rdquo;
              </span>
            </div>
          )}
          {job.tenant_note && (
            <div className={field}>
              <span className={fieldLabel}>Tenant note</span>
              <span className="text-sm leading-snug">
                &ldquo;{job.tenant_note}&rdquo;
              </span>
            </div>
          )}
          <div className={field}>
            <span className={fieldLabel}>Entry</span>
            <span className="text-sm leading-snug">
              {job.entry_note || "Tenant has 24-hour notice."}
              {job.status === "accepted"
                ? " Lockbox code shows at check-in."
                : ""}
            </span>
          </div>
        </div>
        {job.status === "accepted" ? (
          <>
            {brand.tripSharingEnabled ? (
              <OnMyWay
                jobId={job.job_id}
                address={place}
                startedAt={trip.data?.on_my_way_at ?? null}
              />
            ) : (
              <a
                href={navigateUrl(place)}
                className="flex h-12 items-center justify-center rounded-[14px] border border-border text-sm font-bold"
              >
                Open directions in Maps
              </a>
            )}
            <CheckInButton jobId={job.job_id} />
          </>
        ) : (
          <CheckedIn
            jobId={job.job_id}
            checkedInAt={job.checked_in_at}
            lockbox={job.lockbox_code ?? ""}
            photos={{ before: photos.before?.url, after: photos.after?.url }}
          />
        )}
        <JobConversation jobId={job.job_id} />
      <JobConversation jobId={job.job_id} channel="owner" title="Owner messages" who="the property owner, the assigned pro and HBI Operations/Admin" />
        <Link
          href="/pro"
          className="py-2 text-center text-sm font-semibold text-text-2"
        >
          Back to offers
        </Link>
      </div>
    );
  }

  // Step 3: closed (and what happened after).
  const [photoMap, mine] = await Promise.all([
    getJobPhotos([job.job_id]),
    getMyJobs(user.id),
  ]);
  const count = (photoMap[job.job_id] ?? []).length;
  const headline: Record<string, string> = {
    in_review: `${formatCents(job.pro_amount_cents)} pending`,
    approved: `${formatCents(job.pro_amount_cents)} paid (test money)`,
    disputed: `${formatCents(job.pro_amount_cents)} on hold`,
    refunded: "Refunded to the owner",
    cancelled: "Job cancelled",
  };
  const payout: Record<string, string> = {
    in_review: job.review_deadline
      ? `After owner review, 48 hr max · ${timeLeft(new Date(job.review_deadline))}`
      : "After owner review, 48 hr max",
    approved: "Paid",
    disputed: "The owner reported a problem. HBI makes the final call.",
    refunded: "HBI refunded the owner",
    cancelled: "No payout",
  };

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col items-center gap-2 pt-2 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-good text-bg">
          <Check aria-hidden="true" size={32} strokeWidth={3} />
        </div>
        <span className="text-xs font-bold text-good-text">
          STEP 3 OF 3 · JOB CLOSED
        </span>
        <span className="text-[28px] font-extrabold">
          {headline[job.status] ?? job.status}
        </span>
        <span className="text-sm text-text-2">
          {job.title}
          {job.area ? ` · ${job.area}` : ""}
        </span>
      </div>
      <div className="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-[18px]">
        <Row
          label="Sent to owner"
          value={`${count} ${count === 1 ? "photo" : "photos"}`}
        />
        <Row label="Payout" value={payout[job.status] ?? ""} />
        <Row
          label="This week so far"
          value={formatCents(earnedThisWeek(mine))}
        />
      </div>
      <JobConversation jobId={job.job_id} />
      <JobConversation jobId={job.job_id} channel="owner" title="Owner messages" who="the property owner, the assigned pro and HBI Operations/Admin" />
      <Link
        href="/pro"
        className="flex h-[54px] items-center justify-center rounded-[14px] bg-text text-base font-extrabold text-bg"
      >
        Back to offers
      </Link>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-[13px] text-text-2">{label}</span>
      <span className="text-right text-sm font-bold">{value}</span>
    </div>
  );
}
