import { describe, expect, it } from "vitest";
import { leasesEnding, propertyStats, type ResidentRow } from "./portfolio";

const r = (unit_id: string, rent: number, lease_end: string | null, moved_out_at: string | null = null): ResidentRow => ({
  unit_id, full_name: "T", monthly_rent_cents: rent, lease_end, moved_out_at,
});

describe("portfolio", () => {
  it("works out rent and occupancy from active residents only", () => {
    const s = propertyStats(["a", "b", "c"], [r("a", 100000, null), r("b", 50000, null, "2026-01-01"), r("z", 999, null)]);
    expect(s).toEqual({ units: 3, occupied: 1, occupancyPct: 33, rentCents: 100000 });
  });
  it("gives no percentage when there are no units", () => {
    expect(propertyStats([], []).occupancyPct).toBeNull();
  });
  it("finds leases ending within 90 days", () => {
    const now = new Date(2026, 11, 26);
    const list = leasesEnding([r("a", 1, "2027-02-09"), r("b", 1, "2027-06-01"), r("c", 1, "2026-12-01"), r("d", 1, "2027-01-10", "2026-12-20")], 90, now);
    expect(list.map((x) => x.unit_id)).toEqual(["a"]);
  });
});
