import type { JobBreakdownRow } from "@/app/team/money/actions";
import { formatCents } from "@/lib/money";

/** Per-job split for Admin and Bookkeeper: what the owner paid, what the pro keeps, and HBI's fee, cost and net. Test estimates only. */
export function JobBreakdown({ rows }: { rows: JobBreakdownRow[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:col-span-2">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[11px] font-bold tracking-[1.5px] text-text-2">MONEY BY JOB</h2>
        <span className="text-xs text-text-2">
          Owner charge, pro pay, HBI fee, processing cost and HBI net for each paid job. Fee and cost are test estimates.
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-border pt-3 text-[13px] text-text-2">No paid jobs yet.</p>
      ) : (
        <div className="flex flex-col">
          {rows.map((r) => (
            <article key={r.job_id} className="flex flex-col gap-1.5 border-t border-border py-2.5 text-[13px]">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-bold">#{r.job_no} · {r.title}</span>
                <span className="shrink-0 text-xs text-text-2">{r.fee_percent}% fee</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-5">
                <Cell label="Owner paid" value={r.owner_charge_cents} />
                <Cell label="Pro earns" value={r.pro_pay_cents} />
                <Cell label="HBI fee" value={r.hbi_fee_cents} />
                <Cell label="Processing (est.)" value={r.processing_cost_cents} />
                <Cell label="HBI net" value={r.hbi_net_cents} bold />
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Cell({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <div className="flex flex-col">
      <dt className="text-text-3">{label}</dt>
      <dd className={bold ? "font-extrabold" : "font-bold"}>{formatCents(value)}</dd>
    </div>
  );
}
