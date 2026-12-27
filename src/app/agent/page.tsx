import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CalendarCheck, CalendarDays, Coins, Gauge, Handshake, Home, Layers, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Loading, guardSide } from "@/components/SideGuard";
import { baltimoreDate, blockTime, blockHours, standingLevel, standingRule } from "@/config/showings";
import { getAgentData, greeting, placeOf } from "@/lib/agent-data";
import { formatCents } from "@/lib/money";
import { getMyLeads } from "@/lib/agent-leads";
import { getMyAgentProfile } from "@/lib/agent-avatar";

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
  const [data, leads, me] = await Promise.all([getAgentData(), getMyLeads(user.id), getMyAgentProfile(user.id)]);
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your home. Please refresh.</p>;
  const { home, fees } = data;
  const now = new Date();
  const today = baltimoreDate(now);
  const mine = home.picks.filter((p) => !p.cancelled);
  const todays = mine
    .filter((p) => baltimoreDate(new Date(p.starts_at)) === today && new Date(p.ends_at) > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const level = standingLevel(home.score);
  const first = user.fullName.trim().split(/\s+/)[0] || "there";
  const feeTotal = fees.reduce((n, f) => n + f.fee_cents, 0);

  const openBlocks = home.blocks.filter((b) => !b.mine && b.spots - b.picked > 0 && new Date(b.starts_at) > now).length;
  const tiles = [
    { Icon: CalendarCheck, label: "Showings Today", value: String(todays.length), sub: todays.length ? "Still to go" : "None scheduled", href: "/agent/showings", tone: "gold", Deco: CalendarDays },
    { Icon: Layers, label: "Blocks Available", value: String(openBlocks), sub: "Pick your time slots", href: "/agent/blocks", tone: "blue", Deco: Layers },
    { Icon: Gauge, label: "Agent Standing", value: level, sub: home.late_drops_90d === 0 ? `No late drops in ${standingRule.days} days` : `${home.late_drops_90d} late ${home.late_drops_90d === 1 ? "drop" : "drops"}`, href: "/agent/profile", tone: "plain", Deco: level === "Great" ? TrendingUp : Gauge },
    { Icon: Coins, label: "Leasing Fees", value: fees.length ? formatCents(feeTotal) : "$0", sub: fees.length ? `${fees.length} recorded · SAMPLE` : "None yet", href: "/agent/fees", tone: "plain", Deco: Coins },
  ];
  const tone = {
    gold: "border-accent/70 bg-gradient-to-br from-accent/20 via-surface to-surface pulse-gold",
    blue: "border-signal/70 bg-gradient-to-br from-signal/20 via-surface to-surface shadow-[0_0_18px_color-mix(in_srgb,var(--signal)_25%,transparent)]",
    plain: "border-border bg-gradient-to-br from-surface-2 to-surface",
  } as const;

  return (
    <div className="flex flex-col gap-4 pt-1">
      <div className="rise relative -mx-5 overflow-hidden" style={{ "--i": 0 } as React.CSSProperties}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_40%]"
          style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/55 to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex min-h-[170px] items-center gap-3.5 px-5 py-6">
          <span className="rounded-full p-[3px] shadow-[0_0_20px_color-mix(in_srgb,var(--accent)_55%,transparent)] ring-2 ring-accent">
            <Avatar url={me.avatarUrl} name={user.fullName || "Agent"} size={72} />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-[15px] font-bold">{greeting(now)},</span>
            <span className="truncate text-[34px] leading-none font-extrabold text-accent">{first}</span>
            <span className="pt-1 text-[13px] text-text-2">HBI Showings &amp; Leasing</span>
            <Link href="/agent/profile" aria-label={`Standing: ${level}`} className="mt-2 flex w-full max-w-[220px] flex-col gap-1">
              <span className="flex items-baseline justify-between text-xs font-bold">
                <span className="text-text-2">Standing</span>
                <span className={level === "Great" ? "text-good-text" : level === "Good" ? "text-accent" : "text-warn"}>{level}</span>
              </span>
              <span
                className="relative h-2.5 overflow-hidden rounded-full bg-surface-2/80 ring-1 ring-border"
                role="meter"
                aria-valuenow={home.score}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span
                  className={`absolute inset-y-0 left-0 rounded-full ${level === "Great" ? "bg-good shadow-[0_0_10px_var(--good)]" : level === "Good" ? "bg-accent" : "bg-warn"}`}
                  style={{ width: `${home.score}%` }}
                />
                <span aria-hidden className="absolute inset-y-0 left-[70%] w-px bg-text/40" />
                <span aria-hidden className="absolute inset-y-0 left-[90%] w-px bg-text/40" />
              </span>
            </Link>
          </div>
        </div>
      </div>

      {!home.license_checked && (
        <Link
          href="/agent/profile"
          className="rise flex items-center gap-3 rounded-2xl border border-signal bg-signal/10 p-3.5 shadow-[0_0_16px_color-mix(in_srgb,var(--signal)_30%,transparent)]"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          <ShieldCheck aria-hidden size={34} className="shrink-0 text-accent" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-extrabold">License Verification in Progress</span>
            <span className="text-xs text-text-2">
              HBI is reviewing your license. You can browse blocks now and pick once it&apos;s checked.
            </span>
          </span>
          <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3">
        {tiles.map(({ Icon, Deco, label, value, sub, href, tone: t }, i) => (
          <Link
            key={label}
            href={href}
            className={`rise relative flex min-h-[140px] flex-col gap-1 overflow-hidden rounded-2xl border p-3.5 active:scale-[0.98] ${tone[t as keyof typeof tone]}`}
            style={{ "--i": i + 2 } as React.CSSProperties}
          >
            <Deco aria-hidden size={84} strokeWidth={1} className="pointer-events-none absolute -right-3 -bottom-3 text-accent/15" />
            <Icon aria-hidden size={26} className="text-accent" />
            <span className="pt-1.5 text-[15px] font-bold">{label}</span>
            <span className="text-[34px] leading-none font-extrabold">{value}</span>
            <span className="text-xs text-text-2">{sub}</span>
          </Link>
        ))}
      </div>

      <section className={`${box} rise flex flex-col gap-1 border-signal/40 bg-gradient-to-b from-surface-2 to-surface p-4`} style={{ "--i": 6 } as React.CSSProperties} aria-label="Next up today">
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
        href="/agent/leads"
        className="rise flex items-center gap-3 rounded-2xl border border-border bg-gradient-to-br from-surface-2 to-surface p-3.5"
      >
        <Users aria-hidden size={26} className="shrink-0 text-accent" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15px] font-extrabold">My Renter Leads</span>
          <span className="text-xs text-text-2">
            {leads.length === 0 ? "Your own mini CRM. Add your first lead." : `${leads.filter((l) => !l.nurture).length} active · ${leads.filter((l) => l.status === "new" && !l.nurture).length} new`}
          </span>
        </span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
      </Link>

      <Link
        href="/agent/blocks"
        className="glow rise flex h-[56px] items-center justify-center gap-2 rounded-2xl bg-accent text-base font-extrabold text-bg"
        style={{ "--i": 7 } as React.CSSProperties}
      >
        <CalendarDays aria-hidden size={20} />
        Pick showing blocks
      </Link>

      <section aria-label="Coming soon" className="flex flex-col gap-2">
        <span className="text-[11px] font-bold tracking-[1.2px] text-text-2">COMING SOON</span>
        <div className="grid grid-cols-2 gap-2">
          {[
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
