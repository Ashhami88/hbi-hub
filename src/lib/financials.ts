/**
 * Property numbers. Rent comes from resident records, repairs from approved jobs,
 * and value, mortgage and other costs are typed in by the owner. Nothing here is guessed:
 * a missing number stays missing and the screen says "Add".
 */
export type PropertyFinancials = {
  purchase_price_cents: number | null;
  purchase_date: string | null;
  mortgage_balance_cents: number | null;
  est_value_cents: number | null;
  est_value_as_of: string | null;
  est_value_source: string;
  other_costs_yearly_cents: number | null;
};

export function summarize(input: {
  rentCents: number;
  fin: PropertyFinancials | null;
  repairsYearCents: number;
}) {
  const { rentCents, fin, repairsYearCents } = input;
  const value = fin?.est_value_cents ?? null;
  const mortgage = fin?.mortgage_balance_cents ?? null;
  const other = fin?.other_costs_yearly_cents ?? null;
  return {
    yearlyRentCents: rentCents * 12,
    valueCents: value,
    valueAsOf: fin?.est_value_as_of ?? null,
    valueSource: fin?.est_value_source ?? null,
    mortgageCents: mortgage,
    equityCents: value !== null && mortgage !== null ? value - mortgage : null,
    repairsYearCents,
    otherCostsCents: other,
    expensesYearCents: repairsYearCents + (other ?? 0),
  };
}

/** Dollars typed by the owner into cents. Blank is "not entered" (null); anything unreadable is "bad". */
export function parseDollars(raw: string): number | null | "bad" {
  const t = raw.replace(/[$,\s]/g, "");
  if (t === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return "bad";
  const cents = Math.round(Number(t) * 100);
  return Number.isSafeInteger(cents) ? cents : "bad";
}

/** Approved repair money paid in the given calendar year (New York time). */
export function repairsPaidInYear(
  jobs: { status: string; reviewed_at: string | null; total_cents: number }[],
  year: number,
): number {
  return jobs
    .filter(
      (j) =>
        j.status === "approved" &&
        j.reviewed_at &&
        Number(new Date(j.reviewed_at).toLocaleDateString("en-US", { year: "numeric", timeZone: "America/New_York" })) === year,
    )
    .reduce((n, j) => n + j.total_cents, 0);
}
