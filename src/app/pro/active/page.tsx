import { SkylineHeader } from "@/components/SkylineHeader";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { OffersActiveSwitch } from "@/components/pro/OffersActiveSwitch";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import { statusLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import { getMyJobs, getOpenOffers } from "@/lib/pro-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Active />
    </Suspense>
  );
}

const activeLabel: Record<string, string> = {
  accepted: "Accepted · check in when you arrive",
  checked_in: "Checked in · add before and after photos",
  in_review: "Submitted · owner has up to 48 hours to review",
};

async function Active() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const [offers, jobs] = await Promise.all([getOpenOffers(), getMyJobs(user.id)]);
  const mine = jobs.filter((j) =>
    ["accepted", "checked_in", "in_review"].includes(j.status),
  );
  const working = mine.filter((j) => j.status !== "in_review");
  const steps = ["Accepted", "Checked in", "Review", "Done"];
  const stepOf = (s: string) =>
    s === "accepted" ? 0 : s === "checked_in" ? 1 : 2;

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <SkylineHeader title="Active jobs" sub="From check-in to review." />
      <OffersActiveSwitch current="active" offers={offers.length} active={working.length} />
      {mine.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-[18px] border border-border bg-surface p-6 text-center">
          <span className="text-lg font-bold">No active jobs</span>
          <span className="text-sm leading-normal text-text-2">
            Jobs you accept show here, from check-in to review.
          </span>
        </div>
      ) : (
        mine.map((j) => (
          <Link
            key={j.id}
            href={`/pro/job/${j.id}`}
            className="rise glow flex flex-col gap-3 rounded-2xl border border-accent bg-gradient-to-br from-accent/10 via-surface to-surface px-4 py-3.5"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="flex flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                  {j.title}
                  <RefNo value={jobNo(j.job_no)} />
                </span>
                <span className="text-xs text-text-2">
                  {activeLabel[j.status] ?? statusLabel[j.status]}
                </span>
              </span>
              <span className="flex items-center gap-1 text-[15px] font-extrabold text-accent">
                {formatCents(j.pro_amount_cents)}
                <ChevronRight aria-hidden="true" size={18} />
              </span>
            </span>
            <ol className="grid grid-cols-4 gap-1" aria-label="Job progress">
              {steps.map((t, i) => (
                <li key={t} className="flex flex-col gap-1.5">
                  <span className={`h-1 rounded-full ${i <= stepOf(j.status) ? "bg-accent" : "bg-border"}`} />
                  <span className={`text-[10px] ${i <= stepOf(j.status) ? "font-bold text-text" : "text-text-3"}`}>
                    {t}
                  </span>
                </li>
              ))}
            </ol>
          </Link>
        ))
      )}
    </div>
  );
}
