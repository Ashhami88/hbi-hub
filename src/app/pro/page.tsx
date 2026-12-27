import { Suspense } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { IdentityCard } from "@/components/pro/IdentityCard";
import { getMyAvatarUrl } from "@/lib/pro-avatar";
import { OffersActiveSwitch } from "@/components/pro/OffersActiveSwitch";
import { OfferCard } from "@/components/pro/OfferCard";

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
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="rise relative -mx-5 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]" style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/65 to-bg/10" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex items-center gap-4 px-5 py-6">
          <span className="rounded-full p-[3px] shadow-[0_0_20px_color-mix(in_srgb,var(--accent)_55%,transparent)] ring-2 ring-accent">
            <Avatar url={avatarUrl} name={identity.full_name || first || "Pro"} size={80} />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[15px] text-text-2">{greeting}</span>
            <h1 className="truncate text-[30px] leading-none font-extrabold text-accent">{first || "Pro"}</h1>
            <span className="text-[13px] text-text-2">HBI Pro Portal</span>
          </div>
        </div>
      </div>

      <IdentityCard identity={identity} avatarUrl={avatarUrl} />

      <div className="grid grid-cols-2 gap-2.5">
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
