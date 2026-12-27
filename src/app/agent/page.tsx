import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CalendarCheck, CalendarDays, Coins, Gauge, Handshake, Home, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Loading, guardSide } from "@/components/SideGuard";
import { baltimoreDate, blockTime, blockHours, standingLevel, standingRule } from "@/config/showings";
import { getAgentData, greeting, hoursOf, placeOf } from "@/lib/agent-data";
import { formatCents } from "@/lib/money";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AgentHome />
    </Suspense>
  );
}

const box = "rounded-2xl border border-border bg-surface";

/** Agent home: greeting, four real numbers, and what is next today. No trend numbers, only counts. */
async function AgentHome() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const data = await getAgentData();
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your home. Please refresh.</p>;
  const { home, fees } = data;
  const now = new Date();
  const today = baltimoreDate(now);
  const mine = home.picks.filter((p) => !p.cancelled);
  const todays = mine
    .filter((p) => baltimoreDate(new Date(p.starts_at)) === today && new Date(p.ends_at) > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const upcoming = mine.filter((p) => new Date(p.starts_at) > now);
  const weekHours = mine.reduce((h, p) => h + hoursOf(p), 0);
  const level = standingLevel(home.score);
  const first = user.fullName.trim().split(/\s+/)[0] || "there";
  const feeTotal = fees.reduce((n, f) => n + f.fee_cents, 0);

  const tiles = [
    { Icon: CalendarCheck, label: "Showings today", value: String(todays.length), sub: todays.length ? "Still to go" : "None left today", href: "/agent/showings", hot: true },
    { Icon: CalendarDays, label: "Blocks picked", value: String(upcoming.length), sub: `${Number.isInteger(weekHours) ? weekHours : weekHours.toFixed(1)} hr booked`, href: "/agent/blocks", hot: false },
    { Icon: Gauge, label: "Standing", value: level, sub: home.late_drops_90d === 0 ? `No late drops in ${standingRule.days} days` : `${home.late_drops_90d} late ${home.late_drops_90d === 1 ? "drop" : "drops"}`, href: "/agent/profile", hot: false },
    { Icon: Coins, label: "Leasing fees", value: fees.length ? formatCents(feeTotal) : "$0", sub: fees.length ? `${fees.length} recorded · SAMPLE` : "None yet", href: "/agent/fees", hot: false },
  ];

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex items-center gap-3.5">
        <Avatar name={user.fullName || "Agent"} size={64} />
        <div className="flex min-w-0 flex-col">
          <span className="text-[15px] font-bold">{greeting(now)},</span>
          <span className="truncate text-[28px] leading-tight font-extrabold text-accent">{first}</span>
          <span className="text-[13px] text-text-2">HBI showings</span>
        </div>
      </div>

      {!home.license_checked && (
        <div className="rounded-2xl border border-warn bg-surface p-4 text-[13px] font-semibold">
          HBI is still checking your license. You can look at blocks now and pick them once it&apos;s checked.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {tiles.map(({ Icon, label, value, sub, href, hot }) => (
          <Link
            key={label}
            href={href}
            className={`flex min-h-[132px] flex-col gap-1 rounded-2xl border bg-surface p-3.5 ${hot ? "border-accent shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_30%,transparent)]" : "border-border"}`}
          >
            <Icon aria-hidden size={24} className="text-accent" />
            <span className="pt-1 text-sm font-bold">{label}</span>
            <span className="text-[26px] leading-none font-extrabold">{value}</span>
            <span className="text-xs text-text-2">{sub}</span>
          </Link>
        ))}
      </div>

      <section className={`${box} flex flex-col gap-1 p-4`} aria-label="Next up today">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <CalendarDays aria-hidden size={20} className="text-accent" />
            Next up today
          </h2>
          <Link href="/agent/showings" className="text-[13px] font-bold text-accent">
            View all ›
          </Link>
        </div>
        {todays.length === 0 ? (
          <span className="pt-2 text-[13px] text-text-2">
            Nothing left today. Pick a block to fill your week.
          </span>
        ) : (
          <ul className="flex flex-col divide-y divide-border pt-1">
            {todays.map((p) => (
              <li key={p.block_id}>
                <Link href="/agent/showings" className="flex items-center gap-3 py-3">
                  <span aria-hidden className="h-8 w-1 shrink-0 rounded-full bg-signal" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-bold">{blockTime(p.starts_at, p.ends_at)}</span>
                    <span className="truncate text-xs text-text-2">
                      Showing · {placeOf(p)} · {blockHours(p.starts_at, p.ends_at)}
                    </span>
                  </span>
                  <ChevronRight aria-hidden size={18} className="shrink-0 text-text-2" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href="/agent/blocks"
        className="glow flex h-[56px] items-center justify-center gap-2 rounded-2xl bg-accent text-base font-extrabold text-bg"
      >
        <CalendarDays aria-hidden size={20} />
        Pick showing blocks
      </Link>

      <section aria-label="Coming soon" className="flex flex-col gap-2">
        <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">COMING SOON</span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { Icon: Users, label: "Rental leads" },
            { Icon: Home, label: "Properties" },
            { Icon: Handshake, label: "Owner opportunities" },
          ].map(({ Icon, label }) => (
            <div key={label} className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border px-1 text-center text-text-3">
              <Icon aria-hidden size={20} />
              <span className="text-[11px] leading-tight font-bold">{label}</span>
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs leading-snug text-text-3">
        You are paid when a unit rents or a sale closes, not for showing time. Showings only. Licensed agents,
        working under HBI&apos;s broker.
      </p>
    </div>
  );
}
