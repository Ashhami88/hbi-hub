import { Suspense } from "react";
import { JobChat } from "@/components/jobs/JobChat";
import Link from "next/link";
import { Check } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { JobPhotos } from "@/components/owner/JobPhotos";
import { CardLabel, StatusText, tenantCard } from "@/components/tenant/bits";
import { issueLabel, when } from "@/config/repairs";
import { finishedJobStatuses, repairStatus, ticket } from "@/config/tenant";
import { getJobPhotos, latestByKind } from "@/lib/job-photos";
import {
  getReportPhotoUrl,
  getTenantJobs,
  getTenantReports,
  mergeRepairs,
  type TenantRepair,
} from "@/lib/tenant-data";

export default function Page({ params }: PageProps<"/tenant/repairs/[key]">) {
  return (
    <Suspense fallback={<Loading />}>
      <RepairDetail params={params} />
    </Suspense>
  );
}

type Step = { what: string; when: string; done: boolean };

/** The steps of one repair, in tenant words. Future steps show dimmed. */
function steps(r: TenantRepair): Step[] {
  const out: Step[] = [];
  const rep = r.report;
  const job = r.job;
  if (rep)
    out.push({
      what: "You reported it to HBI",
      when: when(rep.created_at),
      done: true,
    });
  if (rep?.status === "closed") {
    out.push({ what: "Closed by HBI", when: when(rep.handled_at), done: true });
    return out;
  }
  if (rep && !job) {
    out.push({ what: "HBI books a pro if needed", when: "", done: false });
    return out;
  }
  if (!job) return out;
  if (rep)
    out.push({
      what: "HBI sent it to your owner",
      when: when(rep.handled_at),
      done: true,
    });
  else
    out.push({
      what: "Repair booked for your unit",
      when: when(job.requested_at),
      done: true,
    });
  if (job.status === "cancelled") {
    out.push({ what: "Cancelled", when: when(job.cancelled_at), done: true });
    return out;
  }
  out.push({
    what: "Owner approved the repair",
    when: when(job.paid_at),
    done: !!job.paid_at,
  });
  out.push({
    what: job.pro_name ? `${job.pro_name} accepted` : "A pro accepts",
    when: when(job.accepted_at),
    done: !!job.accepted_at,
  });
  out.push({
    what: "Pro checked in",
    when: when(job.checked_in_at),
    done: !!job.checked_in_at,
  });
  out.push({
    what: "Work done",
    when: when(job.closed_at),
    done: !!job.closed_at,
  });
  return out;
}

async function RepairDetail({
  params,
}: Pick<PageProps<"/tenant/repairs/[key]">, "params">) {
  const { user, blocked } = await guardSide("tenant");
  if (!user) return blocked;
  const { key } = await params;
  const [reports, jobs] = await Promise.all([
    getTenantReports(),
    getTenantJobs(),
  ]);
  const repair = mergeRepairs(reports, jobs, issueLabel).find(
    (r) => r.key === key,
  );

  if (!repair) {
    return (
      <section className="flex flex-col gap-3 pt-4">
        <h2 className="text-xl font-extrabold">Repair not found</h2>
        <Link href="/tenant/repairs" className="text-sm font-bold text-accent">
          Back to history
        </Link>
      </section>
    );
  }

  const job = repair.job;
  const [jobPhotos, reportPhoto] = await Promise.all([
    job
      ? getJobPhotos([job.job_id])
      : Promise.resolve({} as Awaited<ReturnType<typeof getJobPhotos>>),
    getReportPhotoUrl(repair.report?.photo_path ?? null),
  ]);
  const latest = job ? latestByKind(jobPhotos[job.job_id]) : {};
  const workPhotos = [latest.before, latest.after].filter((p) => !!p);
  const cameBack = repair.report?.came_back_job_id
    ? jobs.find((j) => j.job_id === repair.report!.came_back_job_id)
    : undefined;
  const canReopen = !!job && finishedJobStatuses.includes(job.status);

  return (
    <div className="flex flex-col gap-3.5 pt-1">
      <Link href="/tenant/repairs" className="text-sm font-bold text-accent">
        ‹ Back to history
      </Link>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2.5">
          <h2 className="text-xl font-extrabold">{repair.title}</h2>
          <StatusText {...repairStatus(repair)} />
        </div>
        <span className="text-[13px] text-text-2">
          {[
            ticket(repair.ticket_no) && `Ticket ${ticket(repair.ticket_no)}`,
            repair.report ? issueLabel(repair.report.issue) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>

      <ol className={tenantCard}>
        {steps(repair).map((s, i) => (
          <li
            key={i}
            className={`flex items-start gap-2.5 py-1 ${s.done ? "" : "opacity-50"}`}
          >
            <span
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-good" : "border border-border"}`}
            >
              {s.done && (
                <Check
                  aria-hidden
                  size={12}
                  strokeWidth={3}
                  className="text-bg"
                />
              )}
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold">{s.what}</span>
              {s.when && <span className="text-xs text-text-2">{s.when}</span>}
            </span>
          </li>
        ))}
      </ol>

      {(repair.report?.details || repair.report?.hbi_note || cameBack) && (
        <div className={tenantCard}>
          <CardLabel>NOTES</CardLabel>
          {cameBack && (
            <p className="text-[13px]">
              Linked to your earlier order: {cameBack.title}.
            </p>
          )}
          {repair.report?.details && (
            <p className="text-[13px] whitespace-pre-line">
              You wrote: {repair.report.details}
            </p>
          )}
          {repair.report?.hbi_note && repair.report.status === "closed" && (
            <p className="text-[13px] whitespace-pre-line">
              HBI: {repair.report.hbi_note}
            </p>
          )}
        </div>
      )}

      {(workPhotos.length > 0 || reportPhoto) && (
        <div className={tenantCard}>
          <CardLabel>PHOTOS</CardLabel>
          {workPhotos.length > 0 && <JobPhotos photos={workPhotos} />}
          {reportPhoto && (
            <figure className="flex flex-col gap-1">
              {/* Signed link to private storage, like JobPhotos. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={reportPhoto}
                alt="Your photo of the problem"
                className="h-40 w-full rounded-xl border border-border object-cover"
              />
              <figcaption className="text-xs font-semibold text-text-2">
                Your photo
              </figcaption>
            </figure>
          )}
        </div>
      )}

      {job && <JobChat jobId={job.job_id} channels={[{ id: "tenant", label: "Pro & HBI", who: "this job's tenant, assigned pro and HBI Operations/Admin" }]} />}

      {canReopen && (
        <Link
          href={`/tenant/repairs/new?again=${job!.job_id}`}
          className="flex h-12 items-center justify-center rounded-xl border border-border bg-surface text-sm font-bold"
        >
          This problem came back
        </Link>
      )}
    </div>
  );
}
