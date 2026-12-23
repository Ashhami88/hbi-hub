/** HBI Network (spec 3.7). Scores show after this many approved HBI jobs. */
export const newToHbiUnder = 5;

export type NetworkPro = {
  user_id: string;
  full_name: string;
  trades: string[];
  area: string;
  license_checked: boolean;
  insured: boolean;
  background_checked: boolean;
  jobs_done: number;
  hired_by: number;
  reviews: number;
  avg_stars: number | null;
  hire_again_pct: number | null;
  on_time_pct: number | null;
};

export const isNewToHbi = (p: { jobs_done: number }) =>
  p.jobs_done < newToHbiUnder;

/** "License checked · Insured" (only the checks HBI has done). */
export function checksLine(
  p: Pick<NetworkPro, "license_checked" | "insured" | "background_checked">,
) {
  return [
    p.license_checked && "License checked",
    p.insured && "Insured",
    p.background_checked && "Background checked",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Hired by 3 landlords and managers" */
export const hiredByLine = (n: number) =>
  `Hired by ${n} ${n === 1 ? "landlord or manager" : "landlords and managers"}`;

/** All trades in the list, for the filter, in a steady order. */
export const tradesOf = (pros: { trades: string[] }[]) =>
  [...new Set(pros.flatMap((p) => p.trades))].sort();

/** When the requested pro's first look ends: 2 hours for Urgent, 12 otherwise (test values, matching the database). */
export const firstLookHours = (tier: string) => (tier === "urgent" ? 2 : 12);
