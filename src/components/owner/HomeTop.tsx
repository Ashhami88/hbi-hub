import Link from "next/link";
import { Building2, ChevronRight, Coins, Home, MapPin, Sparkles, Wrench, CalendarDays } from "lucide-react";
import { pulseCounts, pulseLines, type PulseJob } from "@/lib/pulse";

const box = "rounded-2xl border border-border bg-surface";

/** Gold "Request a repair" button. */
export function RequestButton() {
  return (
    <Link
      href="/owner/request"
      className="glow flex h-[56px] items-center gap-3 rounded-2xl bg-accent px-4 text-[15px] font-extrabold text-bg"
    >
      <Wrench aria-hidden size={22} />
      <span className="flex-1">Request a Repair</span>
      <ChevronRight aria-hidden size={20} />
    </Link>
  );
}

/** Property Pulse: a ring and two plain lines made only of real counts. No score, no "healthy". */
export function PulseRing({ jobs }: { jobs: PulseJob[] }) {
  const c = pulseCounts(jobs);
  const active = c.inProgress + c.inReview + c.onHold;
  const line1 = `${active} active ${active === 1 ? "request" : "requests"}`;
  const line2 = `${c.needsApproval} ${c.needsApproval === 1 ? "approval" : "approvals"} needed`;
  return (
    <Link
      href="/owner/request"
      aria-label="Property Pulse"
      className="flex items-center gap-3.5 rounded-2xl border border-signal bg-surface p-3.5"
    >
      <span
        aria-hidden
        className="flex size-[54px] shrink-0 items-center justify-center rounded-full border-[3px] border-signal"
        style={{ boxShadow: "0 0 14px color-mix(in srgb, var(--signal) 55%, transparent)" }}
      >
        <Building2 size={24} className="text-accent" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-extrabold">Property Pulse</span>
        <span className="text-[13px] text-text-2">{line1}</span>
        <span className="text-[13px] text-text-2">{line2}</span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
    </Link>
  );
}

/** Four numbers in one row. Rent and events stay as dashes until rent is connected. */
export function StatStrip({
  properties,
  units,
  rent,
  events,
}: {
  properties: number;
  units: number;
  rent: string;
  events: string;
}) {
  const items = [
    { Icon: Building2, value: String(properties), label: properties === 1 ? "Property" : "Properties" },
    { Icon: Home, value: String(units), label: units === 1 ? "Unit" : "Units" },
    { Icon: Coins, value: rent, label: "Monthly Rent" },
    { Icon: CalendarDays, value: events, label: "Upcoming Events" },
  ];
  return (
    <div className={`${box} grid grid-cols-4 divide-x divide-border py-3`}>
      {items.map(({ Icon, value, label }) => (
        <div key={label} className="flex flex-col items-center gap-1 px-1 text-center">
          <Icon aria-hidden size={20} className="text-accent" />
          <span className="text-[17px] leading-none font-extrabold">{value}</span>
          <span className="text-[11px] leading-tight text-text-2">{label}</span>
        </div>
      ))}
    </div>
  );
}

type Prop = {
  id: string;
  name: string;
  area: string;
  photo_url: string | null;
  units: { id: string }[];
  openRepairs: number;
  occupied: number;
  occupancyPct: number | null;
  rent: string;
};

/** Swipe sideways through property cards. Photos come later; for now a gold building on navy. */
export function PropertyCarousel({ properties }: { properties: Prop[] }) {
  if (properties.length === 0)
    return <div className={`${box} p-4 text-center text-sm text-text-2`}>No properties yet.</div>;
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {properties.map((p) => (
        <Link
          key={p.id}
          href={`/owner/properties/${p.id}`}
          className={`${box} flex w-[88%] shrink-0 snap-center flex-col gap-3 p-3`}
        >
          <div className="flex gap-3">
            {p.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo_url} alt="" className="size-[84px] shrink-0 rounded-xl border border-accent/40 object-cover" />
            ) : (
              <span
                aria-hidden
                className="flex size-[84px] shrink-0 items-center justify-center rounded-xl border border-accent/40"
                style={{ background: "linear-gradient(160deg, #1a2b52, #0b1226)" }}
              >
                <Building2 size={38} className="text-accent" />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-[17px] font-extrabold">{p.name}</span>
              {p.area && (
                <span className="flex items-center gap-1 text-[13px] text-text-2">
                  <MapPin aria-hidden size={14} className="text-accent" />
                  {p.area}
                </span>
              )}
              <span className="flex items-center gap-2 text-[13px] text-text-2">
                {p.occupancyPct !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      p.occupied === 0 ? "bg-warn/20 text-warn" : "bg-good/20 text-good-text"
                    }`}
                  >
                    {p.occupied === 0 ? "Vacant" : p.occupied === p.units.length ? "Occupied" : "Partly occupied"}
                  </span>
                )}
                {p.units.length} {p.units.length === 1 ? "Unit" : "Units"}
              </span>
            </span>
            <ChevronRight aria-hidden size={20} className="self-center text-accent" />
          </div>
          <div className="grid grid-cols-3 divide-x divide-border border-t border-border pt-2.5 text-center">
            <span className="flex flex-col">
              <span className="text-[17px] font-extrabold">{p.occupancyPct === null ? "—" : `${p.occupancyPct}%`}</span>
              <span className="text-[11px] text-text-2">Occupancy</span>
            </span>
            <span className="flex flex-col">
              <span className="text-[17px] font-extrabold">{p.openRepairs}</span>
              <span className="text-[11px] text-text-2">Open {p.openRepairs === 1 ? "Request" : "Requests"}</span>
            </span>
            <span className="flex flex-col">
              <span className="text-[17px] font-extrabold">{p.rent}</span>
              <span className="text-[11px] text-text-2">Monthly Rent</span>
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}

/** A plain-words summary of the same real counts. Not an AI assistant yet. */
export function InsightsBanner({ jobs, leaseEnds = 0 }: { jobs: PulseJob[]; leaseEnds?: number }) {
  const c = pulseCounts(jobs);
  const lines = pulseLines(c);
  const parts = lines.filter((l) => !l.endsWith("completed this month")).slice(0, 2);
  if (leaseEnds) parts.push(`${leaseEnds} ${leaseEnds === 1 ? "lease ends" : "leases end"} within 90 days`);
  const text = parts.length ? parts.join(". ") + "." : "Nothing needs your attention right now.";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-signal bg-surface p-3.5">
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-signal/15">
        <Sparkles size={22} className="text-signal" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-extrabold">HBI Insights</span>
        <span className="text-[13px] leading-snug text-text-2">{text}</span>
      </span>
      <Link
        href="/owner/request"
        className="shrink-0 rounded-xl border border-accent px-3 py-2 text-[13px] font-extrabold text-accent"
      >
        View
      </Link>
    </div>
  );
}
