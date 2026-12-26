import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import {
  NeighborhoodSample,
  PortfolioTiles,
  PortfolioValue,
  PropertiesHero,
  PropertyCard,
  ViewPills,
} from "@/components/owner/PropertiesTop";
import { formatCents } from "@/lib/money";
import { getOwnerJobs, getOwnerProperties, getOwnerResidents } from "@/lib/owner-data";
import { propertyStats } from "@/lib/portfolio";
import { compactMoney, sampleEstimate } from "@/lib/sample-estimates";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Properties />
    </Suspense>
  );
}

const open = new Set(["quoting", "awaiting_payment", "open", "accepted", "checked_in", "in_review", "disputed"]);

/**
 * Properties tab ("Property Intelligence"). Counts, rent and occupancy are real.
 * Value, return and the neighborhood card are TEST samples and are labeled that way.
 */
async function Properties() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [properties, jobs, residents] = await Promise.all([
    getOwnerProperties(),
    getOwnerJobs(),
    getOwnerResidents(),
  ]);

  const cards = properties.map((p) => {
    const s = propertyStats(p.units.map((u) => u.id), residents);
    const est = sampleEstimate(p.id, s.rentCents);
    return {
      id: p.id,
      name: p.name,
      area: p.area,
      photo_url: p.photo_url,
      unitCount: p.units.length,
      occupied: s.occupied,
      occupancyPct: s.occupancyPct,
      rent: s.occupied > 0 ? formatCents(s.rentCents) : "—",
      rentCents: s.rentCents,
      openRepairs: jobs.filter((j) => j.property?.id === p.id && open.has(j.status)).length,
      est: est ? { low: compactMoney(est.lowCents), high: compactMoney(est.highCents), returnPct: est.returnPct } : null,
      valueCents: est?.valueCents ?? 0,
    };
  });

  const units = cards.reduce((n, c) => n + c.unitCount, 0);
  const occupiedUnits = cards.reduce((n, c) => n + c.occupied, 0);
  const occupancyPct = units ? Math.round((occupiedUnits / units) * 100) : null;
  const openRepairs = cards.reduce((n, c) => n + c.openRepairs, 0);
  const totalValue = cards.reduce((n, c) => n + c.valueCents, 0);

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <PropertiesHero />
      <ViewPills />
      <PortfolioTiles properties={cards.length} units={units} occupancyPct={occupancyPct} openRepairs={openRepairs} />
      {totalValue > 0 && <PortfolioValue totalValueCents={totalValue} />}
      <NeighborhoodSample />
      <h2 className="pt-1 text-xl font-extrabold">My Properties</h2>
      {cards.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-text-2">
          No properties yet.
        </div>
      ) : (
        cards.map((c) => <PropertyCard key={c.id} p={c} />)
      )}
    </div>
  );
}
