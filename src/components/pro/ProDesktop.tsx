import Link from "next/link";
import { ChevronRight, Coins, Wrench } from "lucide-react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import { statusLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import type { ProJobSummary } from "@/lib/pro-data";

const box = "rounded-2xl border border-border bg-surface";

/** Right column on computers: the two newest jobs in progress, with View All. Every row is a real job. */
export function MyJobsPanel({ jobs }: { jobs: ProJobSummary[] }) {
  const top = jobs
    .filter((j) => j.status === "accepted" || j.status === "checked_in" || j.status === "in_review")
    .slice(0, 2);
  return (
    <section className={`${box} flex flex-col gap-3 p-4`}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[17px] font-extrabold">
          <Wrench aria-hidden size={20} className="text-accent" /> My Jobs
        </span>
        <Link href="/pro/tickets" className="text-[13px] font-bold text-accent">
          View All ›
        </Link>
      </div>
      {top.length === 0 ? (
        <p className="text-[13px] text-text-2">No jobs in progress.</p>
      ) : (
        top.map((j) => (
          <Link key={j.id} href={`/pro/job/${j.id}`} className="flex items-center gap-2.5 rounded-xl border border-border bg-bg/40 p-3">
            <RefNo value={jobNo(j.job_no)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[14px] font-bold">{j.title}</span>
              <span className="truncate text-[12px] text-text-2">
                {statusLabel[j.status]} · {formatCents(j.pro_amount_cents)}
              </span>
            </span>
            <ChevronRight aria-hidden size={16} className="shrink-0 text-text-2" />
          </Link>
        ))
      )}
    </section>
  );
}

/** Right column on computers: what has been paid and what is still coming, from the money log. */
export function EarningsCard({ paidWeek, paid, pending }: { paidWeek: number; paid: number; pending: number }) {
  return (
    <Link href="/pro/money" className={`${box} flex flex-col gap-2 p-4`}>
      <span className="flex items-center gap-2 text-[17px] font-extrabold">
        <Coins aria-hidden size={20} className="text-accent" /> Earnings
      </span>
      <span className="text-[26px] leading-none font-extrabold text-accent">{formatCents(paidWeek)}</span>
      <span className="text-[12px] text-text-2">Paid this week</span>
      <span className="text-[12px] text-text-2">
        Lifetime {formatCents(paid)} · Pending {formatCents(pending)}
      </span>
    </Link>
  );
}
