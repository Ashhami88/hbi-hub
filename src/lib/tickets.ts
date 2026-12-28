/** Shared bits for the Tickets Center (pure functions, no database). */
export type TicketSource = "tenant_report" | "problem_report" | "followup_task";
export const ticketSources: TicketSource[] = ["tenant_report", "problem_report", "followup_task"];

export type Ticket = {
  source: TicketSource;
  source_id: string;
  ref: string;
  title: string;
  place: string | null;
  department_id: string;
  created_at: string;
  claimed_by: string | null;
  claimed_by_name: string | null;
  claimed_at: string | null;
  escalated_at: string | null;
  waiting_minutes: number;
  flag: "late" | "escalating" | null;
  how?: "hand" | "auto" | null;
};

export type ResolvedTicket = {
  source: TicketSource;
  source_id: string;
  ref: string;
  title: string;
  place: string | null;
  resolved_at: string;
  resolved_by_name: string | null;
};

export type LiveFilter = "waiting" | "mine" | "resolved";
export const liveFilters: { id: LiveFilter; label: string }[] = [
  { id: "waiting", label: "Waiting" },
  { id: "mine", label: "Mine" },
  { id: "resolved", label: "Resolved today" },
];
export function parseLiveFilter(v: unknown): LiveFilter {
  return liveFilters.some((f) => f.id === v) ? (v as LiveFilter) : "waiting";
}

/** Longest wait among these tickets, in minutes (0 if none). */
export function oldestMinutes(list: Ticket[]): number {
  return list.reduce((m, t) => Math.max(m, t.waiting_minutes), 0);
}

export type TicketFilter = "all" | "unclaimed" | "mine" | "late" | "escalated";
export const ticketFilters: { id: TicketFilter; label: string }[] = [
  { id: "unclaimed", label: "Unclaimed" },
  { id: "all", label: "All" },
  { id: "mine", label: "Mine" },
  { id: "late", label: "Late" },
  { id: "escalated", label: "Escalated" },
];

export function parseFilter(v: unknown): TicketFilter {
  return ticketFilters.some((f) => f.id === v) ? (v as TicketFilter) : "unclaimed";
}

/** "38m", "1h 12m", "2d 3h". */
export function waitText(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export function applyFilter(list: Ticket[], filter: TicketFilter, me: string): Ticket[] {
  switch (filter) {
    case "unclaimed":
      return list.filter((t) => !t.claimed_by);
    case "mine":
      return list.filter((t) => t.claimed_by === me);
    case "late":
      return list.filter((t) => t.flag === "late" || t.flag === "escalating");
    case "escalated":
      return list.filter((t) => t.flag === "escalating");
    default:
      return list;
  }
}

/** The four numbers on top. Counts of real tickets only. */
export function ticketCounts(list: Ticket[]) {
  return {
    open: list.length,
    unclaimed: list.filter((t) => !t.claimed_by).length,
    late: list.filter((t) => t.flag).length,
    escalating: list.filter((t) => t.flag === "escalating").length,
  };
}

export function isTicketSource(v: string): v is TicketSource {
  return (ticketSources as string[]).includes(v);
}
