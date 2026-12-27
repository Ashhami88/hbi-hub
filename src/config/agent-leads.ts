/** Agent renter leads (entered by hand). Status names and colors live here. */
export const leadStatuses = ["new", "contacted", "showing_scheduled", "needs_followup"] as const;
export type LeadStatus = (typeof leadStatuses)[number];

export const leadStatusLabel: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  showing_scheduled: "Showing Scheduled",
  needs_followup: "Needs Follow-up",
};

export const leadStatusClass: Record<LeadStatus, string> = {
  new: "bg-accent/15 text-accent",
  contacted: "bg-signal/15 text-signal",
  showing_scheduled: "bg-good/15 text-good-text",
  needs_followup: "bg-purple-500/15 text-purple-300",
};

export type Lead = {
  id: string;
  name: string;
  contact: string;
  bedrooms: string;
  budget_min_cents: number | null;
  budget_max_cents: number | null;
  interested_in: string;
  status: LeadStatus;
  nurture: boolean;
  note: string;
  is_test: boolean;
  created_at: string;
};

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

const money = (c: number) => `$${(c / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
export function budgetText(min: number | null, max: number | null) {
  if (min != null && max != null) return `${money(min)} – ${money(max)}`;
  if (max != null) return `Up to ${money(max)}`;
  if (min != null) return `From ${money(min)}`;
  return "";
}

/** Active = not set aside; New = status new; Nurture = set aside by the agent. */
export type LeadTab = "active" | "new" | "nurture";
export function tabOf(l: Lead): LeadTab[] {
  if (l.nurture) return ["nurture"];
  return l.status === "new" ? ["active", "new"] : ["active"];
}
