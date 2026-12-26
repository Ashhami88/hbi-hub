import { describe, expect, it } from "vitest";
import { ageInDays, nearMyProperties, niceDate, zipOf } from "./radar";
import type { Insight } from "@/config/market-insights";

const item = (id: string, zips: string[]): Insight => ({
  id, category: "development", status: "verified", title: id, summary: "", area: "", zips,
  source: { name: "x", url: "https://x.test" }, published: "2026-03-25",
});

describe("radar helpers", () => {
  it("finds a ZIP in an address", () => {
    expect(zipOf("123 Sample St, Baltimore, MD 21234")).toBe("21234");
    expect(zipOf("123 Sample St, Baltimore, MD 21234-1111")).toBe("21234");
    expect(zipOf("no zip here")).toBeNull();
    expect(zipOf(null)).toBeNull();
  });
  it("matches only items in the owner's ZIPs", () => {
    const s = nearMyProperties([item("a", ["21234"]), item("b", ["21230"]), item("c", [])], ["21234"]);
    expect([...s]).toEqual(["a"]);
  });
  it("formats dates without shifting the day", () => {
    expect(niceDate("2026-03-25")).toBe("Mar 25, 2026");
  });
  it("counts days between dates", () => {
    expect(ageInDays("2026-03-25", "2026-12-26")).toBe(276);
  });
});
