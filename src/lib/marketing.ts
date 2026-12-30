/** Small helpers for the Marketing screens. No data fetching here. */

export const channelLabels: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  other: "Other",
};

/** Letters and colors for the little channel badge. A label only; nothing posts anywhere. */
export const channelBadge: Record<string, { text: string; cls: string }> = {
  instagram: { text: "IG", cls: "bg-pink-500/20 text-pink-300" },
  facebook: { text: "f", cls: "bg-blue-500/20 text-blue-300" },
  linkedin: { text: "in", cls: "bg-sky-500/20 text-sky-300" },
  tiktok: { text: "TT", cls: "bg-white/10 text-white" },
  other: { text: "•", cls: "bg-white/10 text-text-2" },
};

export const statusLabels: Record<string, string> = {
  active: "Active",
  scheduled: "Scheduled",
  ended: "Ended",
};

const NY = "America/New_York";

/** "2026-12-31" -> "Dec 31" (a plain date, no time zone shift). */
export function shortDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Today's date in Baltimore as "YYYY-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: NY });
}

/** "Today", "Overdue" or "Dec 31" for a task due date; "" when none. */
export function dueLabel(due: string | null, now: Date = new Date()): string {
  if (!due) return "";
  const t = todayIso(now);
  if (due === t) return "Today";
  if (due < t) return "Overdue";
  return shortDay(due);
}

/** Width in percent for a progress bar: the biggest value is 100. At least 6 when above zero. */
export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(6, Math.round((value / max) * 100));
}

/** 12430 -> "12,430" */
export const fmt = (n: number) => n.toLocaleString("en-US");
