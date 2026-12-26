import Link from "next/link";
import { Building2, ChevronRight, Home, MapPin, Newspaper, Radar, Map as MapIcon, Sparkles, Landmark, Users, Wrench } from "lucide-react";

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

/** Portfolio and Market Radar are live. Map and AI Advisor need outside services and say so. */
export function ViewPills({ active = "portfolio" }: { active?: "portfolio" | "radar" }) {
  const soon = [
    { Icon: MapIcon, label: "Map" },
    { Icon: Sparkles, label: "AI Advisor" },
  ];
  const on = "flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2.5 text-[13px] font-extrabold text-bg";
  const off = "flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold text-text-2";
  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-accent/40 bg-surface p-1 [scrollbar-width:none]">
      <Link href="/owner/properties" className={active === "portfolio" ? on : off}>
        <Building2 aria-hidden size={16} /> Portfolio
      </Link>
      <Link href="/owner/properties/radar" className={active === "radar" ? on : off}>
        <Radar aria-hidden size={16} /> Market Radar
      </Link>
      {soon.map(({ Icon, label }) => (
        <span key={label} title="Coming soon" className="flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold text-text-3">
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

/** Total of the values the owner typed in. Shows source and date; no growth line until a real source is connected. */
export function PortfolioValue({
  totalValueCents,
  counted,
  of,
  oldestAsOf,
}: {
  totalValueCents: number;
  counted: number;
  of: number;
  oldestAsOf: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-accent/50 bg-surface p-4">
      <span aria-hidden className="flex size-[58px] shrink-0 items-center justify-center rounded-full border-[3px] border-accent">
        <Landmark size={24} className="text-accent" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[13px] text-text-2">Portfolio Value (owner entered)</span>
        <span className="text-[26px] leading-none font-extrabold text-accent">
          ${Math.round(totalValueCents / 100).toLocaleString("en-US")}
        </span>
        <span className="text-[11px] leading-snug text-text-3">
          {counted} of {of} {of === 1 ? "property" : "properties"} · oldest value from {oldestAsOf}. Not a verified market value.
        </span>
      </span>
    </div>
  );
}

/** Newest sourced item from Market Radar, same card layout as before. Opens the full radar. */
export function NeighborhoodUpdate({ title, line, status }: { title: string; line: string; status: string }) {
  return (
    <Link href="/owner/properties/radar" className="flex items-center gap-3 rounded-2xl border border-accent/60 bg-surface p-3">
      <span aria-hidden className="flex size-[64px] shrink-0 items-center justify-center rounded-xl bg-signal/15">
        <Newspaper size={26} className="text-signal" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-signal/20 px-2 py-0.5 text-[10px] font-extrabold text-signal">Market Radar</span>
          <span className="rounded-full bg-good/20 px-2 py-0.5 text-[10px] font-extrabold text-good-text">{status}</span>
        </span>
        <span className="text-[14px] leading-snug font-extrabold">{title}</span>
        <span className="text-[12px] text-text-2">{line}</span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
    </Link>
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
  openRepairs: number;
  money: {
    rent: string;
    rentYear: string;
    value: string | null;
    valueNote: string | null;
    mortgage: string | null;
    equity: string | null;
    repairsYear: string;
    otherCosts: string | null;
    expensesYear: string;
  };
};

const Add = () => <span className="text-[13px] font-bold text-accent">Add</span>;

function Row({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[14px]">
      <span className="text-text-2">{label}</span>
      <span className={strong ? "text-[16px] font-extrabold" : "font-bold"}>{value}</span>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-border pt-4">
      <span className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">{title}</span>
      {children}
    </div>
  );
}

/** A property card in the new look. Real or owner-entered numbers only; a missing number says "Add". */
export function PropertyCard({ p }: { p: Card }) {
  const tag =
    p.occupancyPct === null ? null : p.occupied === 0 ? "Vacant" : p.occupied === p.unitCount ? "Occupied" : "Partly occupied";
  const m = p.money;
  return (
    <section className={`${box} flex flex-col gap-4 border-accent/40 p-4`}>
      <Link href={`/owner/properties/${p.id}`} className="flex gap-3">
        {p.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photo_url} alt="" className="h-[92px] w-[124px] shrink-0 rounded-xl border border-accent/40 object-cover" />
        ) : (
          <span
            aria-hidden
            className="flex h-[92px] w-[124px] shrink-0 items-center justify-center rounded-xl border border-accent/40"
            style={{ background: "linear-gradient(160deg, #1a2b52, #0b1226)" }}
          >
            <Building2 size={40} className="text-accent" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-[19px] leading-tight font-extrabold">{p.name}</span>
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
      </Link>

      <Block title="INCOME">
        <Row label="Monthly rent" value={m.rent} strong />
        <Row label="Rent per year" value={m.rentYear} />
        <Row label="Occupancy" value={p.occupancyPct === null ? "—" : `${p.occupancyPct}%`} />
      </Block>

      <Block title="VALUE AND EQUITY">
        <Row label="Estimated value" value={m.value ?? <Add />} strong />
        {m.valueNote && <span className="-mt-1.5 text-[11px] text-text-3">{m.valueNote}</span>}
        <Row label="Mortgage balance" value={m.mortgage ?? <Add />} />
        <Row label="Potential equity" value={m.equity ?? <span className="text-[13px] text-text-3">Needs value + mortgage</span>} />
      </Block>

      <Block title="EXPENSES THIS YEAR">
        <Row label="Repairs paid" value={m.repairsYear} />
        <Row label="Other yearly costs" value={m.otherCosts ?? <Add />} />
        <Row label="Total so far" value={m.expensesYear} strong />
      </Block>

      <Link
        href={`/owner/properties/${p.id}`}
        className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-3 text-[13px] font-bold"
      >
        <span>{p.openRepairs === 0 ? "No open repairs" : `${p.openRepairs} open ${p.openRepairs === 1 ? "repair" : "repairs"}`}</span>
        <span className="text-accent">Details and your numbers ›</span>
      </Link>
    </section>
  );
}
