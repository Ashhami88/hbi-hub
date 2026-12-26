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

type Row = {
  id: number;
  kind: "hold" | "refund_owner";
  amount_cents: number;
  created_at: string;
  jobs: { title: string } | { title: string }[] | null;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

/** Money tab: what the owner paid and was refunded for repairs. Test money only. */
async function Money() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const db = await createClient();
  const { data, error } = await db
    .from("ledger_entries")
    .select("id, kind, amount_cents, created_at, jobs(title)")
    .in("kind", ["hold", "refund_owner"])
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const paid = rows.filter((r) => r.kind === "hold").reduce((n, r) => n + r.amount_cents, 0);
  const refunded = rows.filter((r) => r.kind === "refund_owner").reduce((n, r) => n + r.amount_cents, 0);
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
