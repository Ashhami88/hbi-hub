"use client";

import { useEffect, useMemo, useState } from "react";
import { kindLabel, type Kind, type MoneyRow } from "@/config/money-tab";
import { shortDate } from "@/config/tenant";
import { formatCents } from "@/lib/money";
import { loadMoneySummary, type MoneySummary } from "@/app/team/money/actions";

type Direction = "all" | "in" | "out";
type Period = "month" | "previous" | "90" | "all";

const kindOptions: { value: "all" | Kind; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "hold", label: "Owner funds held" },
  { value: "hbi_fee", label: "HBI fee" },
  { value: "pay_pro", label: "Pro payout" },
  { value: "refund_owner", label: "Owner refund" },
  { value: "trip_fee_to_pro", label: "Trip fee" },
  { value: "processing_cost", label: "Processing cost (est.)" },
];

const flowFor = (kind: Kind) => {
  if (kind === "hold") return { direction: "in" as const, label: "IN · owner funds held" };
  if (kind === "hbi_fee") return { direction: "in" as const, label: "IN · HBI fee income" };
  if (kind === "pay_pro") return { direction: "out" as const, label: "OUT · pro payout" };
  if (kind === "refund_owner") return { direction: "out" as const, label: "OUT · owner refund" };
  if (kind === "processing_cost") return { direction: "out" as const, label: "OUT · est. processing cost (HBI expense)" };
  return { direction: "out" as const, label: "OUT · trip fee to pro" };
};

const buttonClass = (selected: boolean) =>
  `flex h-9 items-center justify-center rounded-full border px-3 text-xs font-bold ${selected ? "border-accent bg-text text-bg" : "border-border bg-bg text-text"}`;

export function MoneyLog({ rows }: { rows: MoneyRow[] }) {
  const [direction, setDirection] = useState<Direction>("all");
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [period, setPeriod] = useState<Period>("month");
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<{ key: string; value: MoneySummary | null } | null>(null);

  const range = useMemo(() => periodRange(period), [period]);
  const rangeKey = `${range.from}|${range.to}`;

  useEffect(() => {
    let current = true;
    void loadMoneySummary(range.from, range.to).then((result) => {
      if (current) setLoaded({ key: rangeKey, value: result });
    });
    return () => { current = false; };
  }, [range.from, range.to, rangeKey]);

  // Still loading while the answer on hand is for a different period.
  const summaryLoading = loaded?.key !== rangeKey;
  const summary = loaded?.value ?? null;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (direction !== "all" && flowFor(row.kind).direction !== direction) return false;
      if (kind !== "all" && row.kind !== kind) return false;
      const created = new Date(row.created_at).getTime();
      if (range.from !== null && created < Date.parse(range.from)) return false;
      if (created >= Date.parse(range.to)) return false;
      if (needle) {
        const haystack = [row.job_title, row.property_name, row.owner_name, row.pro_name, row.by_name, row.reason]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [direction, kind, query, range, rows]);

  const exportCsv = () => {
    const headers = ["Date", "Direction", "Type", "Amount", "Amount cents", "Job", "Job ID", "Property", "Owner", "Pro", "Recorded by", "Reason"];
    const values = filtered.map((row) => [
      row.created_at,
      flowFor(row.kind).direction === "in" ? "In" : "Out",
      kindLabel[row.kind],
      (row.amount_cents / 100).toFixed(2),
      row.amount_cents,
      row.job_title,
      row.job_id,
      row.property_name,
      row.owner_name ?? "",
      row.pro_name ?? "",
      row.by_name,
      row.reason,
    ]);
    const csv = [headers, ...values]
      .map((record) => record.map(csvCell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `hbi-money-log-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:col-span-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[11px] font-bold tracking-[1.5px] text-text-2">MONEY OVERVIEW</h2>
          <span className="text-xs text-text-2">Period summary and transaction review</span>
        </div>
        <label className="flex flex-col gap-1 text-[11px] font-bold text-text-2">
          Reporting period
          <select value={period} onChange={(event) => setPeriod(event.target.value as Period)} className="h-10 min-w-40 rounded-xl border border-border bg-bg px-2 text-xs text-text">
            <option value="month">This month to date</option>
            <option value="previous">Last month</option>
            <option value="90">Last 90 days</option>
            <option value="all">All dates</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        <SummaryStat label="Owner funds received · held" value={summary?.owner_funds_in} loading={summaryLoading} />
        <SummaryStat label="HBI fees" value={summary?.hbi_fees} loading={summaryLoading} />
        <SummaryStat label="Paid to pros" value={summary?.paid_to_pros} loading={summaryLoading} />
        <SummaryStat label="Refunds" value={summary?.refunds} loading={summaryLoading} />
        <SummaryStat label="Trip fees to pros" value={summary?.trip_fees} loading={summaryLoading} />
        <SummaryStat label="Still held at period end" value={summary?.held_at_end} loading={summaryLoading} />
        <SummaryStat label="Processing cost (est.)" value={summary?.processing_costs} loading={summaryLoading} />
        <SummaryStat label="HBI net (fees − processing)" value={summary?.hbi_net} loading={summaryLoading} />
      </div>
      <p className="text-xs leading-snug text-text-2">
        Held funds are not HBI income. The held balance is cumulative through the selected period end. Processing cost is a test estimate (2.9% + 30¢) paid by HBI, never deducted from pros. This sample ledger is not a bank reconciliation.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[11px] font-bold tracking-[1.5px] text-text-2">TRANSACTIONS · NEWEST FIRST</h3>
          <span className="text-xs text-text-2">{filtered.length} {filtered.length === 1 ? "entry" : "entries"} match</span>
        </div>
        <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="h-9 rounded-full border border-border px-3 text-xs font-bold disabled:opacity-50">
          Export filtered CSV
        </button>
      </div>
      <label htmlFor="money-search" className="sr-only">Search money log</label>
      <input
        id="money-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search job, property, owner or pro"
        className="h-10 rounded-xl border border-border bg-bg px-3 text-sm"
      />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by direction">
        {(["all", "in", "out"] as const).map((value) => (
          <button key={value} type="button" aria-pressed={direction === value} onClick={() => setDirection(value)} className={buttonClass(direction === value)}>
            {value === "all" ? "All" : value === "in" ? "Money in" : "Money out"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[11px] font-bold text-text-2">
          Type
          <select value={kind} onChange={(event) => setKind(event.target.value as "all" | Kind)} className="h-10 rounded-xl border border-border bg-bg px-2 text-xs text-text">
            {kindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <div className="flex items-end text-[11px] text-text-2">Date filter: {periodLabel[period]}</div>
      </div>

      {filtered.length === 0 ? (
        <p className="border-t border-border pt-3 text-[13px] text-text-2">No entries match these filters.</p>
      ) : (
        <div className="flex flex-col">
          {filtered.slice(0, 100).map((row) => {
            const flow = flowFor(row.kind);
            return (
              <article key={row.id} className="flex flex-col gap-1 border-t border-border py-2.5 text-[13px]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-bold">{kindLabel[row.kind]}</span>
                    <span className={`self-start rounded-full px-2 py-0.5 text-[10px] font-extrabold ${flow.direction === "in" ? "bg-good/10 text-good-text" : "bg-warn/10 text-warn"}`}>
                      {flow.label}
                    </span>
                  </div>
                  <span className="shrink-0 font-extrabold">{formatCents(row.amount_cents)}</span>
                </div>
                <span className="text-xs text-text-2">
                  {row.job_title} · {row.property_name} · {shortDate(row.created_at)}
                </span>
                <span className="text-[11px] text-text-3">
                  {[row.owner_name && `Owner: ${row.owner_name}`, row.pro_name && `Pro: ${row.pro_name}`, row.by_name && `Recorded by: ${row.by_name}`, row.reason].filter(Boolean).join(" · ")}
                </span>
              </article>
            );
          })}
          {filtered.length > 100 && <span className="pt-1 text-xs text-text-2">Showing the newest 100 of {filtered.length} matching entries.</span>}
        </div>
      )}
      <span className="border-t border-border pt-2 text-xs text-text-2">
        The log is locked. Each entry records who, what, when, how much and why. The activity list and CSV use the newest 2,000 entries loaded; period summaries use the full ledger.
      </span>
    </section>
  );
}

const periodLabel: Record<Period, string> = {
  month: "this month to date",
  previous: "last month",
  "90": "last 90 days",
  all: "all dates",
};

function periodRange(period: Period) {
  const now = new Date();
  const currentMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  let start: Date | null = null;
  let end = new Date(now);
  if (period === "month") start = currentMonth;
  if (period === "previous") {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    end = currentMonth;
  }
  if (period === "90") start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  return { from: start?.toISOString() ?? null, to: end.toISOString() };
}

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function SummaryStat({
  label,
  value,
  loading,
}: {
  label: string;
  value?: number;
  loading: boolean;
}) {
  return (
    <div className="flex min-h-[72px] flex-col justify-center gap-1 rounded-xl border border-border bg-bg px-2.5 py-2">
      <span className="text-sm font-extrabold">{loading ? "…" : formatCents(value ?? 0)}</span>
      <span className="text-[10px] font-semibold leading-tight text-text-2">{label}</span>
    </div>
  );
}
