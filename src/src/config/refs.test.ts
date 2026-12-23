import { describe, expect, test } from "vitest";
import { blockNo, jobNo } from "./refs";

describe("reference numbers", () => {
  test("jobs and blocks read the same everywhere", () => {
    expect(jobNo(1042)).toBe("J-1042");
    expect(blockNo(107)).toBe("S-0107");
    expect(blockNo(12345)).toBe("S-12345");
    expect(jobNo(null)).toBe("");
  });
});
