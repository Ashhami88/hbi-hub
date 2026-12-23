import { Suspense } from "react";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { JobPhotos } from "@/components/owner/JobPhotos";
import {
  CardLabel,
  CardLink,
  StatusText,
  bigButton,
  tenantCard,
} from "@/components/tenant/bits";
import { EmergencyCard } from "@/components/tenant/EmergencyCard";
import { RentCard } from "@/components/tenant/RentCard";
import { FeedbackCard } from "@/components/tenant/FeedbackCard";
import { LiveVisitMap } from "@/components/tenant/LiveVisitMap";
import { clock, issueLabel, when } from "@/config/repairs";
import {
  arriveBy,
  getReadyTip,
  openJobStatuses,
  recentlyFinished,
  repairStatus,
} from "@/config/tenant";
import { getJobPhotos, latestByKind } from "@/lib/job-photos";
import { getTenantTrip } from "@/lib/trips";
import {
  getTenantHome,
  getTenantJobs,
  getTenantReports,
  getTenantUpdates,
  mergeRepairs,
  type TenantRepair,
} from "@/lib/tenant-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TenantHome />
    </Suspense>
  );
}

/** Tenant home (spec 3.4), top to bottom. */
async function TenantHome() {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const [home, jobs, reports, updates] = await Promise.all([
    getTenantHome(),
    getTenantJobs(),
    getTenantReports(),
    getTenantUpdates(),
  ]);

  if (!home) {
    return (
      <section className="flex flex-col gap-3 pt-6">
        <h2 className="text-xl font-extrabold">
          Your home isn&apos;t set up yet
        </h2>
        <p className="text-sm text-text-2">
          HBI hasn&apos;t linked this account to a unit. Call or email HBI and
          they&apos;ll fix it.
        </p>
        <SignOutButton />
      </section>
    );
  }

  const repairs = mergeRepairs(reports, jobs, issueLabel);
  const visit = repairs.find(
    (r) =>
      r.job && (r.job.status === "accepted" || r.job.status === "checked_in"),
  );
  const trip =
    visit?.job?.status === "accepted"
      ? await getTenantTrip(visit.job.job_id)
      : null;
  const finished = visit ? [] : recentlyFinished(jobs);
  const finishedRepair = finished[0]
    ? repairs.find((r) => r.job?.job_id === finished[0].job_id)
    : undefined;
  const photos = finishedRepair?.job
    ? latestByKind(
        (await getJobPhotos([finishedRepair.job.job_id]))[
          finishedRepair.job.job_id
        ],
      )
    : {};
  const openRepair = repairs.find((r) =>
    r.job
      ? openJobStatuses.includes(r.job.status)
      : r.report?.status === "with_hbi",
  );
  const unsigned = updates.filter((u) => u.kind === "form" && !u.signed_at);
  const announcements = updates.filter((u) => u.kind === "announcement");

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[26px] leading-tight font-extrabold">
          Hi, {home.full_name}
        </h2>
        <span className="text-xs text-text-2">
          Thank you for being a valued resident.
        </span>
      </div>

      {!home.setup_done_at && (
        <Link
          href="/tenant/setup"
          className="flex shrink-0 flex-col gap-1 rounded-2xl border border-accent bg-surface p-4"
        >
          <span className="text-xs font-bold text-accent">
            FINISH SETTING UP
          </span>
          <span className="text-[15px] font-extrabold">
            {
              [
                home.details_confirmed_at,
                home.notices_set_at,
                home.emergency_seen_at,
              ].filter(Boolean).length
            }{" "}
            of 3 done
          </span>
          <span className="text-[13px] text-text-2">
            Confirm your details, choose notices, see the emergency number.
          </span>
        </Link>
      )}

      <RentCard rentCents={home.monthly_rent_cents} dueDay={home.due_day} />

      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3.5">
        <VisitCard
          visit={visit}
          finished={finishedRepair}
          photos={photos}
          trip={trip}
        />

        <div className="flex flex-col gap-3.5">
          {openRepair && (
            <CardLink href={`/tenant/repairs/${openRepair.key}`}>
              <CardLabel>OPEN REPAIR</CardLabel>
              <span className="flex w-full items-center justify-between gap-2.5">
                <span className="min-w-0 truncate text-[15px] font-extrabold">
                  {openRepair.title}
                </span>
                <StatusText {...repairStatus(openRepair)} />
              </span>
            </CardLink>
          )}
          <Link href="/tenant/repairs/new" className={bigButton}>
            Report a new problem
          </Link>
        </div>

        {unsigned.length > 0 && (
          <CardLink href="/tenant/updates">
            <CardLabel>FORMS TO SIGN</CardLabel>
            <span className="text-[15px] font-extrabold">
              {unsigned[0].title}
              {unsigned.length > 1 && ` and ${unsigned.length - 1} more`}
            </span>
            <span className="text-[13px] font-bold text-accent">Sign now</span>
          </CardLink>
        )}

        {announcements.length > 0 && (
          <CardLink href="/tenant/updates">
            <CardLabel>HBI ANNOUNCEMENTS</CardLabel>
            <span className="text-[15px] font-extrabold">
              {announcements[0].title}
            </span>
            <span className="text-[13px] font-bold text-accent">See all</span>
          </CardLink>
        )}

        <EmergencyCard />
      </div>
      <FeedbackCard />

      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}

/** Visits card and live pro map (docs/plans/live-map.md). */
function VisitCard({
  visit,
  finished,
  photos,
  trip,
}: {
  visit?: TenantRepair;
  finished?: TenantRepair;
  photos: ReturnType<typeof latestByKind>;
  trip: Awaited<ReturnType<typeof getTenantTrip>>;
}) {
  const job = visit?.job;
  if (job?.status === "checked_in") {
    return (
      <Link
        href={`/tenant/repairs/${visit!.key}`}
        className="flex shrink-0 flex-col gap-1.5 rounded-2xl border border-good bg-good/10 p-4"
      >
        <CardLabel>VISIT</CardLabel>
        <span className="text-[15px] font-extrabold">
          {job.pro_name ?? "Your pro"} has arrived
        </span>
        <span className="text-[13px] text-text-2">
          Checked in at {clock(job.checked_in_at)}. You&apos;ll see the before
          and after photos here when the job closes.
        </span>
      </Link>
    );
  }
  if (job) {
    return (
      <div className="flex flex-col gap-3.5">
        <Link href={`/tenant/repairs/${visit!.key}`} className={tenantCard}>
          <CardLabel>VISIT</CardLabel>
          <span className="text-[15px] font-extrabold">
            {job.pro_name ?? "A pro"} is booked
          </span>
          <span className="text-[13px] text-text-2">{visit!.title}</span>
          <span className="text-[13px] font-bold">
            Arrive by: {arriveBy[job.tier]}
          </span>
          <span className="text-[13px] text-text-2">
            {getReadyTip[job.issue] ?? getReadyTip.other}
          </span>
        </Link>
        <LiveVisitMap
          jobId={job.job_id}
          proName={job.pro_name ?? "Your pro"}
          jobTitle={visit!.title}
          initialTrip={trip}
        />
      </div>
    );
  }
  if (finished?.job) {
    const shown = [photos.before, photos.after].filter((p) => !!p);
    return (
      <Link href={`/tenant/repairs/${finished.key}`} className={tenantCard}>
        <CardLabel>VISIT</CardLabel>
        <span className="text-[15px] font-extrabold">
          Work done: {finished.title}
        </span>
        <span className="text-[13px] text-text-2">
          {finished.job.pro_name ?? "The pro"} finished on{" "}
          {when(finished.job.closed_at)}.
        </span>
        <JobPhotos photos={shown} />
      </Link>
    );
  }
  return (
    <div className={tenantCard}>
      <CardLabel>VISIT</CardLabel>
      <span className="text-[15px] font-extrabold">No visits scheduled</span>
      <span className="text-xs text-text-2">
        When a pro is booked, their name and arrival time show here.
      </span>
    </div>
  );
}
