import Link from "next/link";
import { Building2, ChevronRight, Home, MapPin, Newspaper, Radar, Map as MapIcon, Sparkles, TrendingUp, Users, Wrench } from "lucide-react";
import { SAMPLE_GROWTH_PCT, sampleTrend } from "@/lib/sample-estimates";

const box = "rounded-2xl border border-border bg-surface";

/** Title block under the skyline. */
export function PropertiesHero() {
  return (
    <div className="flex flex-col gap-1 pt-1">
      <span className="text-xs font-extrabold tracking-[0.2em] text-accent">PROPERTIES</span>
      <h1 className="text-[28px] leading-tight font-extrabold">
        Property <em className="text-accent">Intelligence</em>
      </h1>
      <p className="text-[13px] text-text-2">Your portfolio. Your market. Your next opportunity.</p>
    </div>
  );
}

/** Portfolio is live. The other three need outside services and say so. */
export function ViewPills() {
  const soon = [
    { Icon: Radar, label: "Market Radar" },
    { Icon: MapIcon, label: "Map" },
    { Icon: Sparkles, label: "AI Advisor" },
  ];
  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-accent/40 bg-surface p-1 [scrollbar-width:none]">
      <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2.5 text-[13px] font-extrabold text-bg">
        <Building2 aria-hidden size={16} /> Portfolio
      </span>
      {soon.map(({ Icon, label }) => (
        <span
          key={label}
          title="Coming soon"
          className="flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold text-text-3"
        >
          <Icon aria-hidden size={16} /> {label}
        </span>
      ))}
    </div>
  );
}

/** Four tiles: properties, units, occupancy, open repairs (with a count badge). */
export function PortfolioTiles({
  properties,
  units,
  occupancyPct,
  openRepairs,
}: {
  properties: number;
  units: number;
  occupancyPct: number | null;
  openRepairs: number;
}) {
  const items = [
    { Icon: Building2, value: String(properties), label: properties === 1 ? "Property" : "Properties", badge: 0 },
    { Icon: Home, value: String(units), label: units === 1 ? "Unit" : "Units", badge: 0 },
    { Icon: Users, value: occupancyPct === null ? "—" : `${occupancyPct}%`, label: "Occupancy", badge: 0 },
    { Icon: Wrench, value: String(openRepairs), label: "Open Repairs", badge: openRepairs },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map(({ Icon, value, label, badge }) => (
        <div key={label} className={`${box} relative flex flex-col items-center gap-1 px-1 py-3 text-center`}>
          <Icon aria-hidden size={22} className="text-accent" />
          {badge > 0 && (
            <span className="absolute top-1.5 right-1.5 flex size-[18px] items-center justify-center rounded-full bg-red-600 text-[10px] font-extrabold text-white">
              {badge}
            </span>
          )}
          <span className="text-[19px] leading-none font-extrabold">{value}</span>
          <span className="text-[11px] leading-tight text-text-2">{label}</span>
        </div>
      ))}
    </div>
  );
}

/** TEST estimate: made-up value, growth line. Clearly labeled. */
export function PortfolioValue({ totalValueCents }: { totalValueCents: number }) {
  const pts = sampleTrend(totalValueCents);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const w = 160;
  const h = 56;
  const path = pts
    .map((v, i) => `${i === 0 ? "M" : "L"}${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 4 - ((v - min) / (max - min || 1)) * (h - 8)).toFixed(1)}`)
    .join(" ");
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-signal bg-surface p-3.5">
      <span
        aria-hidden
        className="flex size-[58px] shrink-0 items-center justify-center rounded-full border-[3px] border-accent"
      >
        <TrendingUp size={24} className="text-accent" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[13px] text-text-2">Portfolio Value (Est.)</span>
        <span className="text-[26px] leading-none font-extrabold text-accent">
          ${Math.round(totalValueCents / 100).toLocaleString("en-US")}
        </span>
        <span className="mt-1 flex items-center gap-1.5">
          <span className="rounded-full bg-good/20 px-2 py-0.5 text-[11px] font-bold text-good-text">
            ▲ +{SAMPLE_GROWTH_PCT}% (12 mo)
          </span>
          <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[10px] font-extrabold text-warn">TEST estimate</span>
        </span>
      </span>
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="hidden h-14 w-[34%] shrink-0 min-[380px]:block">
        <path d={path} fill="none" stroke="var(--signal)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** TEST sample: a made-up neighborhood item. Real local news needs an outside data source. */
export function NeighborhoodSample() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-accent/60 bg-surface p-3">
      <span aria-hidden className="flex size-[64px] shrink-0 items-center justify-center rounded-xl bg-signal/15">
        <Newspaper size={26} className="text-signal" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-signal/20 px-2 py-0.5 text-[10px] font-extrabold text-signal">Neighborhood Update</span>
          <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[10px] font-extrabold text-warn">TEST sample</span>
        </span>
        <span className="text-[14px] leading-snug font-extrabold">New Mixed-Use Development</span>
        <span className="text-[12px] text-text-2">0.6 miles away · Approved · Est. Q4 2027</span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
    </div>
  );
}

type Card = {
  id: string;
  name: string;
  area: string;
  photo_url: string | null;
  unitCount: number;
  occupied: number;
  occupancyPct: number | null;
  rent: string;
  rentCents: number;
  openRepairs: number;
  est: { low: string; high: string; returnPct: number } | null;
};

/** A property card in the new look: photo, tag, units, then three numbers. */
export function PropertyCard({ p }: { p: Card }) {
  const tag =
    p.occupancyPct === null ? null : p.occupied === 0 ? "Vacant" : p.occupied === p.unitCount ? "Occupied" : "Partly occupied";
  return (
    <Link href={`/owner/properties/${p.id}`} className={`${box} flex flex-col gap-3 border-accent/40 p-3`}>
      <div className="flex gap-3">
        {p.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photo_url} alt="" className="h-[88px] w-[120px] shrink-0 rounded-xl border border-accent/40 object-cover" />
        ) : (
          <span
            aria-hidden
            className="flex h-[88px] w-[120px] shrink-0 items-center justify-center rounded-xl border border-accent/40"
            style={{ background: "linear-gradient(160deg, #1a2b52, #0b1226)" }}
          >
            <Building2 size={40} className="text-accent" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[18px] leading-tight font-extrabold">{p.name}</span>
          {p.area && (
            <span className="flex items-center gap-1 text-[13px] text-text-2">
              <MapPin aria-hidden size={14} className="text-accent" />
              {p.area}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-2 text-[13px] text-text-2">
            {tag && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  p.occupied === 0 ? "bg-warn/20 text-warn" : "bg-good/20 text-good-text"
                }`}
              >
                {tag}
              </span>
            )}
            {p.unitCount} {p.unitCount === 1 ? "Unit" : "Units"}
          </span>
        </span>
        <ChevronRight aria-hidden size={22} className="self-center text-accent" />
      </div>
      <div className="grid grid-cols-3 divide-x divide-border border-t border-border pt-2.5 text-center">
        <span className="flex flex-col">
          <span className="text-[15px] leading-tight font-extrabold">{p.est ? `${p.est.low}–${p.est.high.replace("$", "")}` : "—"}</span>
          <span className="text-[11px] text-text-2">Est. Value</span>
        </span>
        <span className="flex flex-col">
          <span className="text-[15px] leading-tight font-extrabold">{p.rent}</span>
          <span className="text-[11px] text-text-2">Monthly Rent</span>
        </span>
        <span className="flex flex-col">
          <span className="text-[15px] leading-tight font-extrabold text-good-text">{p.est ? `${p.est.returnPct}%` : "—"}</span>
          <span className="text-[11px] text-text-2">Return (Est.)</span>
        </span>
      </div>
      <div className="flex items-center justify-between text-[12px] text-text-2">
        <span>
          {p.openRepairs === 0 ? "No open repairs" : `${p.openRepairs} open ${p.openRepairs === 1 ? "repair" : "repairs"}`}
        </span>
        {p.est && <span className="font-bold text-warn">Value and return: TEST estimate</span>}
      </div>
    </Link>
  );
}
