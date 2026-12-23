import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { JobBoard } from "@/components/pro/JobBoard";
import Link from "next/link";
import { quoteOutcome } from "@/config/board";
import { formatCents } from "@/lib/money";
import { getJobBoard, getMyQuotes } from "@/lib/pro-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const [jobs, mine] = await Promise.all([getJobBoard(), getMyQuotes()]);
  const done = mine.filter((q) => q.outcome !== "waiting" && !q.test_place);
  return (
    <>
      <AutoRefresh seconds={30} />
      <JobBoard jobs={jobs.filter((j) => !j.test_place)} />
      {done.length > 0 && (
        <section className="mt-5 flex flex-col gap-2" aria-label="Your quotes">
          <span className="text-xs font-bold tracking-wide text-text-2">
            YOUR QUOTES · LAST 14 DAYS
          </span>
          {done.map((q) => {
            const row = (
              <>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-bold">{q.title}</span>
                  <span
                    className={`text-xs ${q.outcome === "picked" ? "font-bold text-good-text" : "text-text-2"}`}
                  >
                    {quoteOutcome[q.outcome]}
                  </span>
                </span>
                <span className="text-sm font-bold">
                  {formatCents(q.amount_cents)}
                </span>
              </>
            );
            const cls =
              "flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3";
            return q.outcome === "picked" ? (
              <Link
                key={q.job_id}
                href={`/pro/job/${q.job_id}`}
                className={cls}
              >
                {row}
              </Link>
            ) : (
              <div key={q.job_id} className={cls}>
                {row}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
