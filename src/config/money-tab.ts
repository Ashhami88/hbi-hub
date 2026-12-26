/** Money tab sums (spec 2.2 Bookkeeper). Test money only until Phase 3. */
export type Kind =
  "hold" | "pay_pro" | "hbi_fee" | "refund_owner" | "trip_fee_to_pro" | "processing_cost";
export type MoneyRow = {
  id: number;
  created_at: string;
  kind: Kind;
  amount_cents: number;
  reason: string;
  job_id: string;
  job_title: string;
  property_name: string;
  owner_id: string;
  owner_name: string | null;
  pro_id: string | null;
  pro_name: string | null;
  by_name: string;
};

export const kindLabel: Record<Kind, string> = {
  hold: "Owner paid (held)",
  pay_pro: "Paid to pro",
  hbi_fee: "HBI fee",
  refund_owner: "Refund to owner",
  trip_fee_to_pro: "Trip fee to pro",
  processing_cost: "Processing cost (est.)",
};

export function moneyTotals(rows: MoneyRow[]) {
  const sum = (k: Kind) =>
    rows.filter((r) => r.kind === k).reduce((n, r) => n + r.amount_cents, 0);
  const t = {
    paidIn: sum("hold"),
    toPros: sum("pay_pro") + sum("trip_fee_to_pro"),
    fees: sum("hbi_fee"),
    refunds: sum("refund_owner"),
  };
  return { ...t, held: t.paidIn - t.toPros - t.fees - t.refunds };
}

export function byOwner(rows: MoneyRow[]) {
  const m = new Map<
    string,
    {
      name: string;
      paidIn: number;
      refunds: number;
      fees: number;
      jobs: Set<string>;
    }
  >();
  for (const r of rows) {
    const o = m.get(r.owner_id) ?? {
      name: r.owner_name ?? "Owner",
      paidIn: 0,
      refunds: 0,
      fees: 0,
      jobs: new Set<string>(),
    };
    if (r.kind === "hold") o.paidIn += r.amount_cents;
    if (r.kind === "refund_owner") o.refunds += r.amount_cents;
    if (r.kind === "hbi_fee") o.fees += r.amount_cents;
    o.jobs.add(r.job_id);
    m.set(r.owner_id, o);
  }
  return [...m.values()]
    .map((o) => ({ ...o, jobs: o.jobs.size }))
    .sort((a, b) => b.paidIn - a.paidIn);
}

export function byPro(rows: MoneyRow[]) {
  const m = new Map<
    string,
    { name: string; paid: number; jobs: Set<string> }
  >();
  for (const r of rows) {
    if ((r.kind !== "pay_pro" && r.kind !== "trip_fee_to_pro") || !r.pro_id)
      continue;
    const p = m.get(r.pro_id) ?? {
      name: r.pro_name ?? "Pro",
      paid: 0,
      jobs: new Set<string>(),
    };
    p.paid += r.amount_cents;
    p.jobs.add(r.job_id);
    m.set(r.pro_id, p);
  }
  return [...m.values()]
    .map((p) => ({ ...p, jobs: p.jobs.size }))
    .sort((a, b) => b.paid - a.paid);
}
