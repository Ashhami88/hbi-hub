import { expect, test } from "vitest";
import { toRate } from "./repairs";

test("owners can rate approved work for 7 days, once", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const job = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    status: "approved" as const,
    reviewed_at: "2026-12-17T12:00:00Z",
    pro_id: "p",
    ...over,
  });
  const jobs = [
    job("a"),
    job("old", { reviewed_at: "2026-12-10T12:00:00Z" }),
    job("rated"),
    job("open", { status: "open" as const }),
    job("nopro", { pro_id: null }),
  ];
  expect(toRate(jobs, new Set(["rated"]), now).map((j) => j.id)).toEqual(["a"]);
});
