import { describe, expect, it } from "vitest";
import { applyFilter, oldestMinutes, parseLiveFilter, parseFilter, ticketCounts, waitText, type Ticket } from "./tickets";

const t = (o: Partial<Ticket>): Ticket => ({
  source: "tenant_report", source_id: "x", ref: "#1", title: "Leak", place: null,
  department_id: "property_operations", created_at: "", claimed_by: null,
  claimed_by_name: null, claimed_at: null, escalated_at: null, waiting_minutes: 5, flag: null, ...o,
});

describe("tickets helpers", () => {
  it("formats waiting time", () => {
    expect(waitText(38)).toBe("38m");
    expect(waitText(72)).toBe("1h 12m");
    expect(waitText(260)).toBe("4h 20m");
    expect(waitText(60 * 27)).toBe("1d 3h");
  });
  it("filters", () => {
    const list = [t({ source_id: "a" }), t({ source_id: "b", claimed_by: "me" }), t({ source_id: "c", flag: "late" }), t({ source_id: "d", flag: "escalating" })];
    expect(applyFilter(list, "unclaimed", "me").map((x) => x.source_id)).toEqual(["a", "c", "d"]);
    expect(applyFilter(list, "mine", "me").map((x) => x.source_id)).toEqual(["b"]);
    expect(applyFilter(list, "late", "me")).toHaveLength(2);
    expect(applyFilter(list, "escalated", "me")).toHaveLength(1);
    expect(applyFilter(list, "all", "me")).toHaveLength(4);
  });
  it("counts and defaults", () => {
    const list = [t({}), t({ flag: "late", claimed_by: "z" }), t({ flag: "escalating" })];
    expect(ticketCounts(list)).toEqual({ open: 3, unclaimed: 2, late: 2, escalating: 1 });
    expect(parseFilter("nope")).toBe("unclaimed");
    expect(parseFilter("mine")).toBe("mine");
  });
  it("live support helpers", () => {
    expect(oldestMinutes([])).toBe(0);
    expect(oldestMinutes([t({ waiting_minutes: 30 }), t({ waiting_minutes: 365 })])).toBe(365);
    expect(parseLiveFilter("resolved")).toBe("resolved");
    expect(parseLiveFilter("x")).toBe("waiting");
  });
});
