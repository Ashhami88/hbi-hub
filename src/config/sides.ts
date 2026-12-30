/**
 * The five sides of the app (spec 2.1 and 3). One list drives the sign-in role
 * picker, the screen headers, the tabs and the access checks, so they never
 * drift apart.
 */
export type AppRole = "pro" | "owner" | "tenant" | "agent" | "team";
export type TeamRole = "admin" | "operations" | "leasing" | "bookkeeper" | "support";

export type Tab = { id: string; label: string; href: string };

export type Side = {
  role: AppRole;
  /** Button text on the sign-in role picker. */
  pickerLabel: string;
  /** Small line under the picker button. */
  pickerNote: string;
  /** Line at the bottom of the sign-in screen for new people. */
  joinLine: string;
  /** Big title in the screen header. */
  title: string;
  path: string;
  /**
   * Where the tabs sit, following the prototype: a bottom bar for pro, owner
   * and tenant, a row of pills at the top for the HBI team, none for agents.
   */
  tabStyle: "bottom" | "top" | "none";
  tabs: Tab[];
  /** Phase in docs/BUILD_PLAN.md where this side's screens get built. */
  builtInPhase: number;
};

export const sides: Side[] = [
  {
    role: "pro",
    pickerLabel: "Pro",
    pickerNote: "Maintenance and inspections",
    joinLine: "New pro? Apply to join the HBI network",
    title: "HBI Pro",
    path: "/pro",
    tabStyle: "bottom",
    tabs: [
      { id: "offers", label: "Offers", href: "/pro" },
      { id: "board", label: "Job board", href: "/pro/board" },
      { id: "money", label: "Money", href: "/pro/money" },
      { id: "profile", label: "Profile", href: "/pro/profile" },
    ],
    builtInPhase: 2,
  },
  {
    role: "owner",
    pickerLabel: "Owner",
    pickerNote: "My properties",
    joinLine: "New owner? Get a management quote",
    title: "Owner",
    path: "/owner",
    tabStyle: "bottom",
    tabs: [
      { id: "home", label: "Home", href: "/owner" },
      { id: "properties", label: "Properties", href: "/owner/properties" },
      { id: "request", label: "Requests", href: "/owner/request" },
      { id: "money", label: "Money", href: "/owner/money" },
      { id: "profile", label: "Profile", href: "/owner/profile" },
    ],
    builtInPhase: 2,
  },
  {
    role: "tenant",
    pickerLabel: "Tenant",
    pickerNote: "My home and rent",
    joinLine: "New tenant? Your invite comes from HBI",
    title: "Tenant",
    path: "/tenant",
    tabStyle: "bottom",
    tabs: [
      { id: "home", label: "Home", href: "/tenant" },
      { id: "repairs", label: "Repairs", href: "/tenant/repairs" },
      { id: "updates", label: "Updates", href: "/tenant/updates" },
    ],
    builtInPhase: 5,
  },
  {
    role: "agent",
    pickerLabel: "Agent",
    pickerNote: "Showing blocks",
    joinLine: "New agent? Apply to show homes for HBI",
    title: "Agent",
    path: "/agent",
    tabStyle: "bottom",
    tabs: [
      { id: "home", label: "Home", href: "/agent" },
      { id: "blocks", label: "Blocks", href: "/agent/blocks" },
      { id: "showings", label: "Showings", href: "/agent/showings" },
      { id: "fees", label: "Fees", href: "/agent/fees" },
      { id: "profile", label: "Profile", href: "/agent/profile" },
    ],
    builtInPhase: 7,
  },
  {
    role: "team",
    pickerLabel: "HBI team",
    pickerNote: "Control center",
    joinLine: "HBI team accounts are set up by HBI",
    title: "Control center",
    path: "/team",
    tabStyle: "top",
    tabs: [
      { id: "today", label: "Today", href: "/team" },
      { id: "jobs", label: "Jobs", href: "/team/jobs" },
      { id: "tickets", label: "Tickets", href: "/team/tickets" },
      { id: "live", label: "Live Support", href: "/team/live" },
      { id: "updates", label: "Updates", href: "/team/updates" },
      { id: "showings", label: "Showings", href: "/team/showings" },
      { id: "leads", label: "Leads", href: "/team/leads" },
      { id: "residents", label: "Residents", href: "/team/residents" },
      { id: "money", label: "Money", href: "/team/money" },
      { id: "marketing", label: "Marketing", href: "/team/marketing" },
      { id: "team", label: "Team", href: "/team/team" },
      { id: "applications", label: "Applications", href: "/team/applications" },
    ],
    builtInPhase: 6,
  },
];

export function getSide(role: string): Side | undefined {
  return sides.find((s) => s.role === role);
}

export const teamRoleLabels: Record<TeamRole, string> = {
  admin: "Admin",
  operations: "Operations",
  leasing: "Leasing",
  bookkeeper: "Bookkeeper",
  support: "Support",
};

/**
 * Which Control center tabs each team role gets (spec 2.2). Screens use this
 * to hide tabs; every screen also checks it on the server, and the database
 * rules are the real lock.
 */
export const teamTabsByRole: Record<TeamRole, string[]> = {
  admin: ["today", "jobs", "updates", "showings", "leads", "residents", "money", "team", "applications", "live", "marketing"],
  operations: ["today", "jobs", "residents"],
  leasing: ["today", "updates", "showings", "leads", "residents"],
  bookkeeper: ["today", "money"],
  support: ["today"],
};

/** What each role can and cannot see, in plain words (shown on the Team tab and to blocked screens). */
export const teamRoleCanSee: Record<
  TeamRole,
  { can: string[]; cannot: string[] }
> = {
  admin: {
    can: ["Everything, including payouts, fees, settings and the team"],
    cannot: [],
  },
  operations: {
    can: [
      "Jobs, disputes and late work",
      "The property map",
      "Residents and invites",
    ],
    cannot: ["Payouts", "HBI fees", "Settings", "Team"],
  },
  leasing: {
    can: [
      "Residents and invites",
      "Announcements and notices",
      "Showing schedules",
    ],
    cannot: ["Any money screens", "Jobs and disputes"],
  },
  bookkeeper: {
    can: [
      "Rent collected and late",
      "Owner payouts and statements",
      "HBI fees",
    ],
    cannot: ["Resident details", "Jobs and disputes"],
  },
  support: {
    can: [
      "Tickets and Live Support (with the People & Support department)",
      "Applications, view only",
    ],
    cannot: ["Money", "Jobs", "Approvals", "Team"],
  },
};
