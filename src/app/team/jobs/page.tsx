import { Suspense } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock, PlayCircle, Users, Wrench, Zap } from "lucide-react";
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
    { label: "Total jobs", n: counts.all, Icon: Wrench, cls: "border-signal/50 from-signal/15", icon: "text-signal" },
    { label: "In progress", n: rows.filter((r) => r.chip === "In Progress" || r.chip === "Assigned").length, Icon: PlayCircle, cls: "border-signal/50 from-signal/15", icon: "text-signal" },
    { label: "Completed", n: counts.done, Icon: CheckCircle2, cls: "border-good/50 from-good/15", icon: "text-good-text" },
    { label: "Late", n: counts.late, Icon: Clock, cls: "border-red-400/50 from-red-400/15", icon: "text-red-300" },
    { label: "Needs review", n: counts.review, Icon: AlertTriangle, cls: "border-accent/60 from-accent/15", icon: "text-accent" },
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
    <div className="flex flex-col gap-3.5 pt-2 xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start xl:gap-x-5">
      <div className="flex min-w-0 flex-col gap-3.5">
        <div className="flex gap-3 pt-1">
          <span className="w-1 shrink-0 rounded-full bg-accent" />
          <div className="flex flex-col">
            <h1 className="text-[22px] leading-tight font-extrabold xl:text-[26px]">
              Property Operations <span className="text-accent">Command Center</span>
            </h1>
            <span className="text-[13px] text-text-2">Jobs, dispatch, and property work in real time.</span>
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
          {tiles.map(({ label, n, Icon, cls, icon }) => (
            <div key={label} className={`glow flex items-center gap-3 rounded-2xl border bg-gradient-to-br to-surface px-3 py-3 ${cls}`}>
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-black/40 ${icon}`}>
                <Icon aria-hidden size={22} />
              </span>
              <span className="flex flex-col">
                <span className="text-[11px] text-text-2">{label}</span>
                <span className="text-[26px] leading-none font-extrabold">{n}</span>
              </span>
            </div>
          ))}
        </div>
        <JobsTable rows={rows} counts={counts} actionCards={actionCards} />
      </div>

      <aside className="grid min-w-0 gap-3.5 md:grid-cols-3 md:items-start xl:sticky xl:top-6 xl:flex xl:flex-col xl:items-stretch">
        <section className="flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4">
          <span className="flex items-center gap-2 text-[16px] font-extrabold"><Activity aria-hidden size={18} className="text-accent" /> Activity Feed</span>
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
        <section className="flex flex-col gap-1.5 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4">
          <span className="flex items-center gap-2 text-[16px] font-extrabold"><Users aria-hidden size={18} className="text-accent" /> Pro Status</span>
          {pros.length === 0 ? (
            <span className="text-[13px] text-text-2">No pros on jobs yet.</span>
          ) : (
            pros.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 text-[12px]">
                <span className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${p.busy ? "bg-accent" : "bg-good-text"}`} />
                  {p.name}
                </span>
                <span className="shrink-0 text-text-2">{p.label}</span>
              </div>
            ))
          )}
        </section>
        <section className="flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4">
          <span className="flex items-center gap-2 text-[16px] font-extrabold"><Zap aria-hidden size={18} className="text-accent" /> Quick Actions</span>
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
