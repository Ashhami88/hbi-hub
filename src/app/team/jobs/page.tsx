import { Suspense } from "react";
import Link from "next/link";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { JobsTable } from "@/components/team/JobsTable";
import { TeamJobCard } from "@/components/team/TeamJobCard";
import { TenantReportCard } from "@/components/team/TenantReportCard";
import { buildActivity, buildProStatus, buildRows, tabCounts, ago } from "@/lib/jobs-table";
import { loadControl } from "@/lib/team-cards";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Jobs />
    </Suspense>
  );
}

const dot = { good: "bg-good-text", gold: "bg-accent", blue: "bg-signal", grey: "bg-text-2" } as const;
const quick = [
  { label: "Tickets", href: "/team/tickets" },
  { label: "Live Support", href: "/team/live" },
  { label: "Showings", href: "/team/showings" },
  { label: "Residents", href: "/team/residents" },
];

async function Jobs() {
  const { user, blocked } = await guardTeamTab("jobs");
  if (!user) return blocked;

  const { jobs, cards, reportCards, names } = await loadControl();
  const rows = buildRows(jobs, names, new Set(cards.map((c) => c.id)));
  const counts = tabCounts(rows);
  const activity = buildActivity(jobs, names);
  const pros = buildProStatus(jobs, names);
  const now = new Date();

  const tiles = [
    { label: "Total jobs", n: counts.all },
    { label: "In progress", n: rows.filter((r) => r.chip === "In Progress" || r.chip === "Assigned").length },
    { label: "Completed", n: counts.done },
    { label: "Late", n: counts.late, hot: counts.late > 0 },
    { label: "Needs review", n: counts.review },
  ];

  const actionCards = (
    <div className="flex flex-col gap-3">
      {reportCards.length > 0 && (
        <>
          <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">TENANT REPORTS · {reportCards.length}</span>
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
            {reportCards.map((r) => (
              <TenantReportCard key={r.id} report={r} />
            ))}
          </div>
        </>
      )}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        {cards.map((c) => (
          <TeamJobCard key={c.id} job={c} />
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5 pt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-x-5">
      <div className="flex min-w-0 flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {tiles.map((t) => (
            <div key={t.label} className={`flex flex-col gap-0.5 rounded-[14px] border bg-surface px-3 py-2.5 ${t.hot ? "border-accent/70" : "border-border"}`}>
              <span className={`text-2xl font-extrabold ${t.hot ? "text-accent" : ""}`}>{t.n}</span>
              <span className="text-xs text-text-2">{t.label}</span>
            </div>
          ))}
        </div>
        <JobsTable rows={rows} counts={counts} actionCards={actionCards} />
      </div>

      <aside className="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-6">
        <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <span className="text-[15px] font-extrabold">Activity Feed</span>
          {activity.length === 0 ? (
            <span className="text-[13px] text-text-2">Nothing yet.</span>
          ) : (
            activity.map((a) => (
              <div key={a.key} className="flex gap-2.5">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[a.tone]}`} />
                <span className="flex flex-col text-[12px] leading-snug">
                  {a.text}
                  <span className="text-[11px] text-text-2">{ago(a.at, now)}</span>
                </span>
              </div>
            ))
          )}
        </section>
        <section className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4">
          <span className="text-[15px] font-extrabold">Pro Status</span>
          {pros.length === 0 ? (
            <span className="text-[13px] text-text-2">No pros on jobs yet.</span>
          ) : (
            pros.map((p) => (
              <div key={p.id} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${p.busy ? "bg-accent" : "bg-good-text"}`} />
                  {p.name}
                </span>
                <span className="text-text-2">{p.label}</span>
              </div>
            ))
          )}
        </section>
        <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <span className="text-[15px] font-extrabold">Quick Actions</span>
          <div className="grid grid-cols-2 gap-2">
            {quick.map((q) => (
              <Link key={q.href} href={q.href} className="rounded-xl border border-accent px-2 py-2.5 text-center text-[12px] font-extrabold text-accent">
                {q.label}
              </Link>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
