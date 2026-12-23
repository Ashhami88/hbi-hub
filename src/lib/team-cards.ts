import "server-only";
import { jobNo } from "@/config/refs";
import { teamKind, type TeamKind } from "@/config/repairs";
import { getJobPhotos } from "@/lib/job-photos";
import { formatCents, timeLeft } from "@/lib/money";
import {
  getNames,
  getOpenReports,
  getTeamJobs,
  getTenantReportsForTeam,
  type TeamJob,
} from "@/lib/team-data";
import type { TeamCardData } from "@/components/team/TeamJobCard";
import type { TenantReportCardData } from "@/components/team/TenantReportCard";
import { when } from "@/config/repairs";

/** Made by scripts/seed.ts for tests/db/jobs.test.ts. */
const AUTOMATED_TEST_PROPERTY = "Automated test property";

const hours = (from: string, now: Date) =>
  Math.max(
    0,
    Math.floor((now.getTime() - new Date(from).getTime()) / 3_600_000),
  );

/** Every job the team can see, plus the ones needing action turned into cards. */
export async function loadControl(now: Date = new Date()) {
  // The automated tests run on their own fake property; keep their jobs out of the team's lists.
  const jobs = (await getTeamJobs()).filter(
    (j) => j.property?.name !== AUTOMATED_TEST_PROPERTY,
  );
  const tagged = jobs.map((j) => ({ job: j, kind: teamKind(j, now) }));
  const actionable = tagged.filter(
    (t): t is { job: TeamJob; kind: TeamKind } => t.kind !== null,
  );
  const [names, photos, reports, tenantReports] = await Promise.all([
    getNames(jobs.flatMap((j) => [j.owner_id, j.pro_id])),
    getJobPhotos(
      actionable
        .filter((t) => t.kind === "dispute" || t.kind === "review")
        .map((t) => t.job.id),
    ),
    getOpenReports(
      actionable.filter((t) => t.kind === "dispute").map((t) => t.job.id),
    ),
    getTenantReportsForTeam(),
  ]);

  const reportCards: TenantReportCardData[] = tenantReports
    .filter((r) => !r.automatedTest)
    .map((r) => ({
      id: r.id,
      ticket_no: r.ticket_no,
      issue: r.issue,
      details: r.details,
      sub: `${r.place} · ${r.tenantName} · ${when(r.created_at)}`,
      photoUrl: r.photoUrl,
      cameBackTitle: r.cameBackTitle,
      ownerPremium: r.ownerPremium,
      priceNote:
        r.totalCents == null
          ? "No SAMPLE price is set for this issue yet."
          : r.totalCents <= r.ownerLimitCents
            ? `Owner pays ${formatCents(r.totalCents)} (SAMPLE Open call price). That's under their ${formatCents(r.ownerLimitCents)} auto-approve limit, so it goes straight to pros.`
            : `Owner pays ${formatCents(r.totalCents)} (SAMPLE Open call price). It waits for their OK.`,
    }));

  const place = (j: TeamJob) =>
    [j.property?.name, j.unit?.label].filter(Boolean).join(" · ");

  const cards: TeamCardData[] = actionable.map(({ job: j, kind }) => {
    const owner = names[j.owner_id] ?? "Owner";
    const pro = j.pro_id ? (names[j.pro_id] ?? "the pro") : null;
    let title = j.title;
    let note = "";
    const cardPhotos = (photos[j.id] ?? []).map((p) => ({
      label: p.kind === "before" ? "Before" : "After",
      url: p.url,
    }));
    if (kind === "dispute") {
      const r = reports[j.id];
      title = `Dispute: ${j.title.toLowerCase()}`;
      note = r
        ? `${r.reason}${r.note ? `: "${r.note}"` : ""}. ${place(j)} · ${owner} · ${pro}. Money held until you decide.`
        : `On hold. ${place(j)} · ${owner} · ${pro}.`;
      if (r) cardPhotos.push({ label: "Problem", url: r.photoUrl });
    }
    if (kind === "late") {
      title = `Late: ${j.title.toLowerCase()}`;
      note =
        j.status === "open"
          ? `Paid ${hours(j.paid_at!, now)} hr ago and no pro has taken it. ${place(j)}.`
          : `${pro} accepted but hasn't checked in. Paid ${hours(j.paid_at!, now)} hr ago. ${place(j)}.`;
    }
    if (kind === "wait")
      note = `Waiting on owner approval for ${hours(j.requested_at, now)} hr. ${place(j)} · ${owner}.`;
    if (kind === "review")
      note = `Owner review, ${j.review_deadline ? timeLeft(new Date(j.review_deadline), now).toLowerCase() : "48 hr"}. Pays automatically after that. ${place(j)} · ${pro}.`;
    return {
      id: j.id,
      kind,
      ref: jobNo(j.job_no),
      title,
      price: formatCents(j.total_cents),
      note,
      photos: cardPhotos,
    };
  });

  const order: Record<TeamKind, number> = {
    dispute: 0,
    late: 1,
    wait: 2,
    review: 3,
  };
  cards.sort((a, b) => order[a.kind] - order[b.kind]);
  return { jobs, cards, reportCards, names, place };
}
