import { describe, expect, test } from "vitest";
import {
  byOwner,
  byPro,
  moneyTotals,
  type Kind,
  type MoneyRow,
} from "./money-tab";

let n = 0;
const row = (
  kind: Kind,
  amount: number,
  job = "j1",
  owner = "o1",
  pro: string | null = "p1",
): MoneyRow => ({
  id: ++n,
  created_at: "2026-12-10T00:00:00Z",
  kind,
  amount_cents: amount,
  reason: "",
  job_id: job,
  job_title: "Job",
  property_name: "B",
  owner_id: owner,
  owner_name: owner,
  pro_id: pro,
  pro_name: pro,
  by_name: "Automatic",
});

describe("money tab sums", () => {
  const rows = [
    row("hold", 11000),
    row("pay_pro", 10000),
    row("hbi_fee", 1000), // paid job
    row("hold", 5500, "j2", "o2"), // still held
    row("hold", 2200, "j3", "o1"),
    row("refund_owner", 2200, "j3", "o1"), // refunded
  ];

  test("totals and what is still held", () => {
    expect(moneyTotals(rows)).toEqual({
      paidIn: 18700,
      toPros: 10000,
      fees: 1000,
      refunds: 2200,
      held: 5500,
    });
  });

  test("by owner and by pro", () => {
    expect(
      byOwner(rows).map((o) => [o.name, o.paidIn, o.refunds, o.fees, o.jobs]),
    ).toEqual([
      ["o1", 13200, 2200, 1000, 2],
      ["o2", 5500, 0, 0, 1],
    ]);
    expect(byPro(rows)).toEqual([{ name: "p1", paid: 10000, jobs: 1 }]);
  });
});
