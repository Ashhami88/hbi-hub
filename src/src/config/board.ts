import type { RepairIssue, TimingTier } from "@/config/repairs";

/** One row of the pro's Job board (the database's job_board()). */
export type BoardJob = {
  job_id: string;
  job_no: number;
  kind: "set" | "quote";
  title: string;
  issue: RepairIssue;
  tier: TimingTier;
  pro_amount_cents: number | null;
  area: string;
  for_you: boolean;
  quote_count: number;
  my_quote_cents: number | null;
  posted_at: string;
  closes_at: string | null;
  /** On the automated test property: hidden on screen. */
  test_place: boolean;
};

/** One of the pro's own quotes from the last 14 days (my_quotes()). */
export type MyQuote = {
  job_id: string;
  title: string;
  area: string;
  amount_cents: number;
  outcome: "picked" | "waiting" | "closed" | "cancelled" | "not_picked";
  sent_at: string;
  test_place: boolean;
};

export const quoteOutcome: Record<MyQuote["outcome"], string> = {
  picked: "Picked · the job is yours",
  waiting: "Waiting for the owner",
  closed: "Quotes closed · waiting for the owner",
  cancelled: "The owner cancelled the job",
  not_picked: "The owner picked another quote",
};

export type BoardWhen = "all" | "today" | "week";

/** Days a tier gives the pro to finish: Urgent same day, Premium next day, Standard up to 5. */
const tierDays: Record<TimingTier, number> = {
  urgent: 0,
  premium: 1,
  standard: 5,
};

const zone = "America/New_York";
const dayOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });

/** The Baltimore day the work is due, as YYYY-MM-DD. */
export function dueDay(job: Pick<BoardJob, "tier" | "posted_at">): string {
  const posted = new Date(job.posted_at);
  return dayOf(new Date(posted.getTime() + tierDays[job.tier] * 86_400_000));
}

/** Today: due today or earlier. This week: due within the next 7 days. */
export function matchesWhen(
  job: BoardJob,
  when: BoardWhen,
  now = new Date(),
): boolean {
  if (when === "all") return true;
  const due = dueDay(job);
  if (when === "today") return due <= dayOf(now);
  return due <= dayOf(new Date(now.getTime() + 7 * 86_400_000));
}

/** The tag on each card: Yours, Quote sent, Quote, You set price (owner picked you) or Set price. */
export function boardTag(job: BoardJob): string {
  if (job.kind === "quote") return job.my_quote_cents ? "Quote sent" : "Quote";
  return job.for_you ? "Yours" : "Set price";
}

/** Quotes go up and down in $10 steps, $25 to $5,000. */
export const quoteStepCents = 1000;
export const quoteMinCents = 2500;
export const quoteMaxCents = 500000;
export const clampQuote = (c: number) =>
  Math.min(quoteMaxCents, Math.max(quoteMinCents, Math.round(c / 100) * 100));
