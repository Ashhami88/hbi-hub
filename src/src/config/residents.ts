/** Residents tab rules (spec 3.6 and 3.8). Pure helpers so they can be tested. */
export type ResidentRow = {
  id: string;
  full_name: string;
  email: string;
  monthly_rent_cents: number;
  due_day: number;
  created_at: string;
  signed_up_at: string | null;
  details_confirmed_at: string | null;
  notices_set_at: string | null;
  emergency_seen_at: string | null;
  setup_done_at: string | null;
  building: string;
  unit: string;
};

export type ResidentStatus = "invited" | "signed_up" | "setup_done";
export const statusOf = (r: ResidentRow): ResidentStatus =>
  r.setup_done_at ? "setup_done" : r.signed_up_at ? "signed_up" : "invited";

/** After this many days stuck on a step, HBI should reach out (spec 3.8: "who needs help"). */
export const HELP_AFTER_DAYS = 3;
const DAY = 86_400_000;

export function needsHelp(r: ResidentRow, now = new Date()): boolean {
  const s = statusOf(r);
  if (s === "invited")
    return (
      now.getTime() - new Date(r.created_at).getTime() > HELP_AFTER_DAYS * DAY
    );
  if (s === "signed_up")
    return (
      now.getTime() - new Date(r.signed_up_at!).getTime() >
      HELP_AFTER_DAYS * DAY
    );
  return false;
}

export const checklistSteps = (r: ResidentRow) => [
  { label: "Confirmed details", done: !!r.details_confirmed_at },
  { label: "Chose notices", done: !!r.notices_set_at },
  { label: "Saw emergency number", done: !!r.emergency_seen_at },
];

export function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return (
    ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"
  );
}
