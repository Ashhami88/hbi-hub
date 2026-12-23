import { describe, expect, test } from "vitest";
import { sides } from "@/config/sides";
import { canOpenSide, homePathFor, isAppRole, safeNextPath } from "./access";

describe("who can open which side", () => {
  test("a person opens only the sides they hold", () => {
    expect(canOpenSide(["owner"], "owner")).toBe(true);
    expect(canOpenSide(["owner"], "team")).toBe(false);
    expect(canOpenSide([], "tenant")).toBe(false);
  });

  test("one person can hold several roles", () => {
    expect(canOpenSide(["owner", "tenant"], "tenant")).toBe(true);
    expect(canOpenSide(["owner", "tenant"], "owner")).toBe(true);
  });

  test("after sign-in, people land on their first side", () => {
    expect(homePathFor(["tenant"])).toBe("/tenant");
    expect(homePathFor([])).toBeNull();
  });

  test("only the five sides are accepted from the sign-in form", () => {
    expect(isAppRole("pro")).toBe(true);
    expect(isAppRole("admin")).toBe(false);
    expect(sides.map((s) => s.role)).toEqual([
      "pro",
      "owner",
      "tenant",
      "agent",
      "team",
    ]);
  });
});

describe("links stay inside the app", () => {
  test("outside addresses fall back to a safe page", () => {
    expect(safeNextPath("/set-password")).toBe("/set-password");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath(null, "/sign-in")).toBe("/sign-in");
  });
});
