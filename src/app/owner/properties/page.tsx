import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import {
  NeighborhoodUpdate,
  PortfolioTiles,
  PortfolioValue,
  PropertiesHero,
  PropertyCard,
  ViewPills,
} from "@/components/owner/PropertiesTop";
import { insights } from "@/config/market-insights";
import { niceDate, nearMyProperties, zipOf } from "@/lib/radar";
import { formatCents } from "@/lib/money";
import { getOwnerFinancials, getOwnerJobs, getOwnerProperties, getOwnerResidents } from "@/lib/owner-data";
import { propertyStats } from "@/lib/portfolio";
import { repairsPaidInYear, summarize } from "@/lib/financials";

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
 * Value, mortgage and other costs are typed in by the owner. The neighborhood card shows the top sourced Market Radar item.
 */
async function Properties() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [properties, jobs, residents, finances] = await Promise.all([
    getOwnerProperties(),
    getOwnerJobs(),
    getOwnerResidents(),
    getOwnerFinancials(),
  ]);
  const year = Number(new Date().toLocaleDateString("en-US", { year: "numeric", timeZone: "America/New_York" }));

  const cards = properties.map((p) => {
    const st = propertyStats(p.units.map((u) => u.id), residents);
    const mine = jobs.filter((j) => j.property?.id === p.id);
    const sum = summarize({ rentCents: st.rentCents, fin: finances[p.id] ?? null, repairsYearCents: repairsPaidInYear(mine, year) });
    const dash = (c: number | null) => (c === null ? null : formatCents(c));
    return {
      id: p.id,
      name: p.name,
      area: p.area,
      photo_url: p.photo_url,
      unitCount: p.units.length,
      occupied: st.occupied,
      occupancyPct: st.occupancyPct,
      openRepairs: mine.filter((j) => open.has(j.status)).length,
      money: {
        rent: st.occupied > 0 ? formatCents(st.rentCents) : "—",
        rentYear: st.occupied > 0 ? formatCents(sum.yearlyRentCents) : "—",
        value: dash(sum.valueCents),
        valueNote: sum.valueCents !== null ? `${finances[p.id]?.est_value_source} · as of ${sum.valueAsOf}` : null,
        mortgage: dash(sum.mortgageCents),
        equity: dash(sum.equityCents),
        repairsYear: formatCents(sum.repairsYearCents),
        otherCosts: dash(sum.otherCostsCents),
        expensesYear: formatCents(sum.expensesYearCents),
      },
      valueCents: sum.valueCents ?? 0,
      valueAsOf: sum.valueAsOf,
    };
  });

  const myZips = properties.map((p) => zipOf(p.address)).filter((z): z is string => !!z);
  const nearIds = nearMyProperties(insights, myZips);
  const top = [...insights].sort((a, b) => Number(nearIds.has(b.id)) - Number(nearIds.has(a.id)) || b.published.localeCompare(a.published))[0];

  const units = cards.reduce((n, c) => n + c.unitCount, 0);
  const occupiedUnits = cards.reduce((n, c) => n + c.occupied, 0);
  const occupancyPct = units ? Math.round((occupiedUnits / units) * 100) : null;
  const openRepairs = cards.reduce((n, c) => n + c.openRepairs, 0);
  const withValue = cards.filter((c) => c.valueCents > 0);
  const totalValue = withValue.reduce((n, c) => n + c.valueCents, 0);
  const oldestAsOf = withValue.map((c) => c.valueAsOf ?? "").sort()[0] ?? "";

  return (
    <div className="flex flex-col gap-4 pt-2">
      <PropertiesHero />
      <ViewPills />
      <PortfolioTiles properties={cards.length} units={units} occupancyPct={occupancyPct} openRepairs={openRepairs} />
      {totalValue > 0 && (
        <PortfolioValue totalValueCents={totalValue} counted={withValue.length} of={cards.length} oldestAsOf={oldestAsOf} />
      )}
      {top && (
        <NeighborhoodUpdate
          title={top.title}
          line={`${top.source.name} · ${niceDate(top.published)}`}
          status={top.status === "verified" ? "Verified" : "Planned"}
        />
      )}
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
