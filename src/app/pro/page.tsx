import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { jobNo } from "@/config/refs";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { OfferCard } from "@/components/pro/OfferCard";
import { earnedThisWeek, statusLabel } from "@/config/repairs";
import { formatCents } from "@/lib/money";
import { getMyJobs, getMyServiceArea, getOpenOffers } from "@/lib/pro-data";
import { serviceAreaMatch } from "@/config/serviceArea";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Offers />
    </Suspense>
  );
}

const activeLabel: Record<string, string> = {
  accepted: "Accepted · check in when you arrive",
  checked_in: "Checked in · add before and after photos",
};

async function Offers() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const db = await createClient();
  const [offers, jobs, settings, myArea] = await Promise.all([
    getOpenOffers(),
    getMyJobs(user.id),
    db.from("app_settings").select("offer_expiry_seconds").single(),
    getMyServiceArea(user.id),
  ]);
  const active = jobs.filter(
    (j) => j.status === "accepted" || j.status === "checked_in",
  );
  const offer = offers[0];
  const week = earnedThisWeek(jobs);
  const done = jobs.filter((j) => j.status === "approved").length;
  const first = user.fullName.trim().split(/\s+/)[0] ?? "";
  const hour = Number(
    new Date().toLocaleString("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/New_York",
    }),
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const inReview = jobs
    .filter((j) => j.status === "in_review")
    .reduce((n, j) => n + j.pro_amount_cents, 0);

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <section className="flex flex-col gap-0.5 pt-1">
        <h1 className="text-2xl font-extrabold">
          {greeting}
          {first ? (
            <>
              , <span className="text-accent">{first}</span>
            </>
          ) : null}
        </h1>
        <span className="text-[13px] text-text-2">Pro Portal</span>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <Tile label="Available jobs" value={String(offers.length)} href="/pro/board" />
        <Tile label="Active jobs" value={String(active.length)} sub="In progress" />
        <Tile
          label="Earnings"
          value={formatCents(week)}
          sub={`This week · ${formatCents(inReview)} in review`}
          href="/pro/money"
          gold
        />
        <Tile label="Jobs done" value={String(done)} sub="All time" />
      </div>

      {active.length > 0 && (
        <section
          className="flex flex-col gap-2"
          aria-label="Your jobs in progress"
        >
          <span className="text-xs font-bold tracking-wide text-text-2">
            MY ACTIVE JOB
          </span>
          {active.map((j) => {
            const step = j.status === "checked_in" ? 1 : 0;
            return (
              <Link
                key={j.id}
                href={`/pro/job/${j.id}`}
                className="flex flex-col gap-3 rounded-2xl border border-accent bg-surface px-4 py-3.5"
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
                  {["Accepted", "Checked in", "Review", "Done"].map((t, i) => (
                    <li key={t} className="flex flex-col gap-1.5">
                      <span
                        className={`h-1 rounded-full ${i <= step ? "bg-accent" : "bg-border"}`}
                      />
                      <span
                        className={`text-[10px] ${i <= step ? "font-bold text-text" : "text-text-3"}`}
                      >
                        {t}
                      </span>
                    </li>
                  ))}
                </ol>
              </Link>
            );
          })}
        </section>
      )}

      {offer ? (
        <OfferCard
          key={offer.job_id}
          offer={offer}
          expirySeconds={settings.data?.offer_expiry_seconds ?? 120}
          moreWaiting={offers.length - 1}
          areaMatch={serviceAreaMatch(myArea, offer.area).status}
        />
      ) : (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-[18px] border border-border bg-surface p-6 text-center">
          <span className="text-lg font-bold">No offers right now</span>
          <span className="text-sm leading-normal text-text-2">
            When an owner pays for a repair, the offer shows here. This screen
            checks for new offers by itself.
          </span>
          <AutoRefresh />
        </div>
      )}

      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  href,
  gold,
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
  gold?: boolean;
}) {
  const cls = `flex min-h-[92px] flex-col gap-1 rounded-2xl border bg-surface p-3.5 ${gold ? "border-accent glow" : "border-border"}`;
  const body = (
    <>
      <span className="text-xs text-text-2">{label}</span>
      <span className={`text-2xl font-extrabold ${gold ? "text-accent" : ""}`}>
        {value}
      </span>
      {sub && <span className="text-[11px] text-text-2">{sub}</span>}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
