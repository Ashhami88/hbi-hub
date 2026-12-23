/** "$95" for whole dollars, "$93.50" otherwise. Amounts are stored in cents. */
export function formatCents(cents: number): string {
  const dollars = cents / 100;
  const whole = Number.isInteger(dollars);
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** HBI's fee on a pro's price, rounded to the cent (same rule as the database). */
export function feeCents(proCents: number, feePercent: number): number {
  return Math.round((proCents * feePercent) / 100);
}

/** "47 hr left", "35 min left" or "Time's up" until a deadline. */
export function timeLeft(deadline: Date, now: Date = new Date()): string {
  const ms = deadline.getTime() - now.getTime();
  if (ms <= 0) return "Time's up";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${Math.max(minutes, 1)} min left`;
  return `${Math.floor(minutes / 60)} hr left`;
}
