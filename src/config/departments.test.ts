import { describe, expect, it } from "vitest";
import { departments, departmentForTab, tabsFor } from "@/config/departments";
import { teamTabsByRole } from "@/config/sides";

describe("department list", () => {
  it("has the seven departments", () => {
    expect(departments.map((d) => d.id)).toEqual([
      "property_operations",
      "resident_services",
      "finance",
      "people_support",
      "administration",
      "reporting",
      "marketing",
    ]);
  });

  it("puts every existing tab in exactly one department (except Today)", () => {
    const all = new Set(Object.values(teamTabsByRole).flat());
    all.delete("today");
    for (const tab of all) {
      expect(departments.filter((d) => d.tabs.includes(tab))).toHaveLength(1);
    }
  });

  it("finds the department for a tab", () => {
    expect(departmentForTab("money")?.id).toBe("finance");
    expect(departmentForTab("today")).toBeUndefined();
  });

  it("never takes away what a role already had", () => {
    for (const tabs of Object.values(teamTabsByRole)) {
      const result = tabsFor({ roleTabs: tabs, departmentIds: [], fullAccess: false });
      for (const t of tabs) expect(result).toContain(t);
    }
  });

  it("adds a department's screens, and Full Access gets all", () => {
    const fin = tabsFor({ roleTabs: ["today"], departmentIds: ["property_operations"], fullAccess: false });
    expect(fin).toContain("jobs");
    expect(fin).not.toContain("team");
    const full = tabsFor({ roleTabs: [], departmentIds: [], fullAccess: true });
    expect(full).toEqual(expect.arrayContaining(["jobs", "money", "team", "applications", "leads"]));
  });
});

describe("connected departments", () => {
  it("only adds screens for departments whose database rules are connected", () => {
    const r = tabsFor({ roleTabs: [], departmentIds: ["property_operations", "administration"], fullAccess: false });
    expect(r).toContain("jobs");
    expect(r).not.toContain("team");
    expect(tabsFor({ roleTabs: [], departmentIds: ["finance"], fullAccess: false })).toContain("money");
    const rs = tabsFor({ roleTabs: [], departmentIds: ["resident_services"], fullAccess: false });
    expect(rs).toEqual(expect.arrayContaining(["residents", "updates", "showings", "leads"]));
    expect(rs).not.toContain("jobs");
  });

  it("gives a Support person only Today until a department is added", () => {
    expect(teamTabsByRole.support).toEqual(["today"]);
    const none = tabsFor({ roleTabs: teamTabsByRole.support, departmentIds: [], fullAccess: false });
    expect(none).not.toContain("money");
    expect(none).not.toContain("jobs");
    const withDept = tabsFor({ roleTabs: teamTabsByRole.support, departmentIds: ["people_support"], fullAccess: false });
    expect(withDept).toEqual(expect.arrayContaining(["tickets", "live", "applications"]));
    for (const banned of ["money", "jobs", "team", "residents", "leads"]) expect(withDept).not.toContain(banned);
  });
});
