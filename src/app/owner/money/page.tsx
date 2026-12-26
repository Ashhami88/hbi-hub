import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { formatCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Money />
    </Suspense>
  );
}

type JobRef = { title: string; property: { name: string } | { name: string }[] | null };

type Row = {
  id: number;
  kind: "hold" | "refund_owner";
  amount_cents: number;
  created_at: string;
  jobs: JobRef | JobRef[] | null;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

/** Money tab: what the owner paid and was refunded for repairs. Test money only. */
async function Money() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const db = await createClient();
  const { data: mine } = await db.from("jobs").select("id").eq("owner_id", user.id);
  const myJobIds = (mine ?? []).map((j) => j.id);
  const { data, error } = await db
    .from("ledger_entries")
    .select("id, kind, amount_cents, created_at, jobs(title, property:properties(name))")
    .in("kind", ["hold", "refund_owner"])
    .in("job_id", myJobIds.length ? myJobIds : ["00000000-0000-0000-0000-000000000000"])
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const paid = rows.filter((r) => r.kind === "hold").reduce((n, r) => n + r.amount_cents, 0);
  const refunded = rows.filter((r) => r.kind === "refund_owner").reduce((n, r) => n + r.amount_cents, 0);
  const net = (r: Row) => (r.kind === "hold" ? r.amount_cents : -r.amount_cents);
  const group = (key: (r: Row) => string) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + net(r));
    return [...m.entries()];
  };
  const byProperty = group((r) => {
    const job = Array.isArray(r.jobs) ? r.jobs[0] : r.jobs;
    const prop = Array.isArray(job?.property) ? job?.property[0] : job?.property;
    return prop?.name ?? "Other";
  }).sort((a, b) => b[1] - a[1]);
  const byYear = group((r) =>
    new Date(r.created_at).toLocaleDateString("en-US", { year: "numeric", timeZone: "America/New_York" }),
  ).sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold">Money</h1>
        <p className="text-[13px] text-text-2">What you paid for repairs. Test money for now.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1 rounded-2xl border border-accent bg-surface p-3.5">
          <span className="text-[11px] font-extrabold tracking-[1.2px] text-text-2">PAID FOR REPAIRS</span>
          <span className="text-[22px] font-extrabold text-accent">{formatCents(paid)}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-3.5">
          <span className="text-[11px] font-extrabold tracking-[1.2px] text-text-2">REFUNDED</span>
          <span className="text-[22px] font-extrabold">{formatCents(refunded)}</span>
        </div>
      </div>
      <p className="text-xs leading-normal text-text-2">
        Rent payouts and statements show here once rent is connected.
      </p>
      {rows.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5">
          {[
            { title: "REPAIR COSTS BY PROPERTY", items: byProperty },
            { title: "REPAIR COSTS BY YEAR", items: byYear },
          ].map((g) => (
            <section key={g.title} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3.5">
              <span className="text-[11px] font-extrabold tracking-[1.2px] text-text-2">{g.title}</span>
              {g.items.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-semibold">{k}</span>
                  <span className="font-extrabold">{formatCents(v)}</span>
                </div>
              ))}
            </section>
          ))}
          <span className="text-xs text-text-3">Paid minus refunds. The latest 100 payments are counted.</span>
        </div>
      )}
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-text-2">
          Nothing here yet. When you approve a repair, the payment shows up here.
        </div>
      ) : (
        <ol className="flex flex-col" aria-label="Payments">
          {rows.map((r) => {
            const job = Array.isArray(r.jobs) ? r.jobs[0] : r.jobs;
            return (
              <li key={r.id} className="flex items-start justify-between gap-3 border-t border-border py-3">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-bold">{r.kind === "hold" ? "Paid" : "Refund"}</span>
                  <span className="text-xs text-text-2">{[job?.title, when(r.created_at)].filter(Boolean).join(" · ")}</span>
                </span>
                <span className={`text-[15px] font-extrabold ${r.kind === "refund_owner" ? "text-good-text" : ""}`}>
                  {r.kind === "refund_owner" ? "+" : ""}
                  {formatCents(r.amount_cents)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
