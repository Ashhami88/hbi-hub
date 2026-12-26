/** Plain numbers about rent and occupancy, worked out only from the owner's own resident records. */
export type ResidentRow = {
  unit_id: string;
  full_name: string;
  monthly_rent_cents: number;
  lease_end: string | null;
  moved_out_at: string | null;
};

const active = (r: ResidentRow) => !r.moved_out_at;

export function propertyStats(unitIds: string[], residents: ResidentRow[]) {
  const mine = residents.filter((r) => unitIds.includes(r.unit_id) && active(r));
  const occupied = new Set(mine.map((r) => r.unit_id)).size;
  return {
    units: unitIds.length,
    occupied,
    occupancyPct: unitIds.length ? Math.round((occupied / unitIds.length) * 100) : null,
    rentCents: mine.reduce((n, r) => n + r.monthly_rent_cents, 0),
  };
}

/** Leases ending from today through the next `days` days. */
export function leasesEnding(residents: ResidentRow[], days = 90, now: Date = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const to = from + days * 86_400_000;
  return residents.filter((r) => {
    if (!active(r) || !r.lease_end) return false;
    const t = new Date(`${r.lease_end}T00:00:00`).getTime();
    return t >= from && t <= to;
  });
}
