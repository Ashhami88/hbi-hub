import { Suspense } from "react";
import Link from "next/link";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { TeamJobCard } from "@/components/team/TeamJobCard";
import { TenantReportCard } from "@/components/team/TenantReportCard";
import { teamTiles, type TeamKind } from "@/config/repairs";
import { loadControl } from "@/lib/team-cards";

export default function Page({ searchParams }: PageProps<"/team/jobs">) {
  return (
    <Suspense fallback={<Loading />}>
      <Jobs searchParams={searchParams} />
    </Suspense>
  );
}

async function Jobs({
  searchParams,
}: Pick<PageProps<"/team/jobs">, "searchParams">) {
  const { user, blocked } = await guardTeamTab("jobs");
  if (!user) return blocked;

  const { show } = await searchParams;
  const pick = teamTiles.some((t) => t.kind === show)
    ? (show as TeamKind)
    : null;
  const { cards, reportCards } = await loadControl();
  const shown = pick ? cards.filter((c) => c.kind === pick) : cards;

  return (
    <div className="flex flex-col gap-3 pt-2">
      {!pick && reportCards.length > 0 && (
        <>
          <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">
            TENANT REPORTS · {reportCards.length}
          </span>
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
            {reportCards.map((r) => (
              <TenantReportCard key={r.id} report={r} />
            ))}
          </div>
          <span className="pt-1 text-[11px] font-bold tracking-[1.2px] text-text-2">
            JOBS
          </span>
        </>
      )}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {teamTiles.map((t) => {
          const on = pick === t.kind;
          return (
            <Link
              key={t.kind}
              href={on ? "/team/jobs" : `/team/jobs?show=${t.kind}`}
              aria-current={on ? "true" : undefined}
              className={`flex flex-col gap-0.5 rounded-[14px] border bg-surface px-3 py-2.5 ${on ? "border-accent" : "border-border"}`}
            >
              <span className="text-2xl font-extrabold">
                {cards.filter((c) => c.kind === t.kind).length}
              </span>
              <span className="text-xs text-text-2">{t.label}</span>
            </Link>
          );
        })}
      </div>
      {pick && (
        <Link href="/team/jobs" className="text-xs font-semibold text-text-2">
          Showing {teamTiles.find((t) => t.kind === pick)!.label.toLowerCase()}{" "}
          · show all
        </Link>
      )}
      {shown.length === 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4 text-sm font-bold text-good-text">
          All clear here.
        </div>
      )}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        {shown.map((c) => (
          <TeamJobCard key={c.id} job={c} />
        ))}
      </div>
    </div>
  );
}
