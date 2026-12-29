import { Suspense } from "react";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { IdentityCard } from "@/components/pro/IdentityCard";
import { getMyAvatarUrl } from "@/lib/pro-avatar";
import { OffersActiveSwitch } from "@/components/pro/OffersActiveSwitch";
import { OfferCard } from "@/components/pro/OfferCard";
import { EarningsCard, MyJobsPanel } from "@/components/pro/ProDesktop";

import { formatCents } from "@/lib/money";
import { getMyJobs, getEarningsBreakdown, getMyIdentity, getMyServiceArea, getOpenOffers } from "@/lib/pro-data";
import { serviceAreaMatch } from "@/config/serviceArea";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Offers />
    </Suspense>
  );
}

async function Offers() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const db = await createClient();
  const [offers, jobs, settings, myArea, earn, avatarUrl, identity] = await Promise.all([
    getOpenOffers(),
    getMyJobs(user.id),
    db.from("app_settings").select("offer_expiry_seconds").single(),
    getMyServiceArea(user.id),
    getEarningsBreakdown(user.id),
    getMyAvatarUrl(user.id),
    getMyIdentity(user.fullName),
  ]);
  const active = jobs.filter(
    (j) => j.status === "accepted" || j.status === "checked_in",
  );
  const offer = offers[0];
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

  return (
    <div className="flex flex-col gap-3.5 pt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-x-5">
      {/* Left column. On phones this is the whole page, in the same order as before. */}
      <div className="flex min-w-0 flex-col gap-3.5">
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

      <IdentityCard identity={identity} avatarUrl={avatarUrl} />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label="Available jobs" value={String(offers.length)} href="/pro/board" />
        <Tile label="Active jobs" value={String(active.length)} sub="In progress" href="/pro/active" />
        <Tile
          label="Paid this week"
          value={formatCents(earn.paid_week_cents)}
          sub={`Lifetime ${formatCents(earn.paid_cents)} · Pending ${formatCents(earn.pending_cents)}`}
          href="/pro/money"
          gold
        />
        <Tile label="Jobs done" value={String(done)} sub="All time" />
      </div>

      <OffersActiveSwitch current="offers" offers={offers.length} active={active.length} />

      {offer ? (
        <OfferCard
          key={offer.job_id}
          offer={offer}
          expirySeconds={settings.data?.offer_expiry_seconds ?? 120}
          moreWaiting={offers.length - 1}
          areaMatch={serviceAreaMatch(myArea, offer.area).status}
        />
      ) : (
        <div className="rise mt-6 flex flex-col items-center gap-2 rounded-[18px] border border-accent/40 bg-gradient-to-br from-accent/10 via-surface to-surface p-6 text-center">
          <span className="text-lg font-bold">No offers right now</span>
          <span className="text-sm leading-normal text-text-2">
            When an owner pays for a repair, the offer shows here. This screen
            checks for new offers by itself.
          </span>
          <AutoRefresh />
        </div>
      )}

      <div className="mt-4 lg:hidden">
        <SignOutButton />
      </div>
      </div>
      {/* Right column, computers only. */}
      <aside className="sticky top-6 hidden min-w-0 flex-col gap-3.5 lg:flex">
        <MyJobsPanel jobs={jobs} />
        <EarningsCard paidWeek={earn.paid_week_cents} paid={earn.paid_cents} pending={earn.pending_cents} />
      </aside>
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
  const cls = `rise glow flex min-h-[92px] flex-col gap-1 rounded-2xl border bg-gradient-to-br from-accent/10 via-surface to-surface p-3.5 ${gold ? "border-accent" : "border-accent/40"}`;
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
