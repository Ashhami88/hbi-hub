/**
 * The seven HBI Team departments and which Control center screens belong to
 * each (department map, Step 1). This is only a list: it changes nothing on
 * screen by itself. The database table `departments` uses the same ids.
 *
 * Rule for opening a screen: the person has the department that owns the
 * screen, OR their current role already allowed it. Nobody loses access.
 * Admin and Full Access always see everything.
 */
export type DepartmentId =
  | "property_operations"
  | "resident_services"
  | "finance"
  | "people_support"
  | "administration"
  | "reporting"
  | "marketing";

export type Department = {
  id: DepartmentId;
  label: string;
  /** Team tab ids (see teamTabsByRole in sides.ts) that live in this department. */
  tabs: string[];
};

export const departments: Department[] = [
  { id: "property_operations", label: "Property Operations", tabs: ["jobs"] },
  {
    id: "resident_services",
    label: "Resident Services",
    tabs: ["residents", "updates", "showings", "leads"],
  },
  { id: "finance", label: "Finance", tabs: ["money"] },
  { id: "people_support", label: "People & Support", tabs: ["applications", "live"] },
  { id: "administration", label: "Administration", tabs: ["team"] },
  { id: "reporting", label: "Reporting & Intelligence", tabs: [] },
  { id: "marketing", label: "Marketing", tabs: ["marketing"] },
];

/**
 * Departments whose database rules already accept membership. A department is
 * added here only in the same step that teaches its database checks about it,
 * so nobody is shown a screen the database would then refuse.
 */
export const connectedDepartments: DepartmentId[] = [
  "property_operations",
  "resident_services",
  "finance",
  "people_support",
  "marketing",
];

/** Today and Tickets open for everyone on the team. Tickets lists only the tickets of the departments a person is in. */
export const alwaysOpenTabs = ["today", "tickets"];

export function departmentLabel(id: string): string {
  return departments.find((d) => d.id === id)?.label ?? id;
}

/** Which department owns a tab (undefined for Today). */
export function departmentForTab(tab: string): Department | undefined {
  return departments.find((d) => d.tabs.includes(tab));
}

/**
 * Tabs a person may open: Today, the tabs their role already allowed, plus
 * every tab of the departments they belong to. Full Access gets all of them.
 */
export function tabsFor(opts: {
  roleTabs: string[];
  departmentIds: string[];
  fullAccess: boolean;
}): string[] {
  const all = departments.flatMap((d) => d.tabs);
  if (opts.fullAccess) return [...alwaysOpenTabs, ...all];
  // (Full Access is a database-wide switch, so it already passes every check.)
  const fromDepartments = departments
    .filter(
      (d) =>
        connectedDepartments.includes(d.id) && opts.departmentIds.includes(d.id),
    )
    .flatMap((d) => d.tabs);
  return Array.from(
    new Set([...alwaysOpenTabs, ...opts.roleTabs, ...fromDepartments]),
  );
}
