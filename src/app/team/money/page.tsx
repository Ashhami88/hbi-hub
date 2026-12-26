import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { brand } from "@/config/brand";
import {
  byOwner,
  byPro,
  type MoneyRow,
} from "@/config/money-tab";
import { shortDate } from "@/config/tenant";
import { formatCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { MoneyLog } from "@/components/team/MoneyLog";
import { JobBreakdown } from "@/components/team/JobBreakdown";
import { loadJobBreakdown } from "@/app/team/money/actions";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Money />
    </Suspense>
  );
}

type Rent = {
  property_id: string;
  property_name: string;
  owner_name: string | null;
  units: number;
  occupied: number;
  expected_rent_cents: number;
};

const TEST_PLACE = "Automated test property";
const card =
  "flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4";
const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[11px] font-bold tracking-[1.5px] text-text-2">
    {children}
  </span>
);

/** Money (Admin and Bookkeeper, spec 2.2). Everything is test money until Phase 3. */
async function Money() {
  const { user, blocked } = await guardTeamTab("money");
  if (!user) return blocked;
  const db = await createClient();
  const jobBreakdown = await loadJobBreakdown();
  const [log, rent, feeRows] = await Promise.all([
    db.rpc("money_log", { p_limit: 2000 }),
    db.rpc("rent_roll"),
    db.rpc("leasing_fees_list"),
  ]);
  const fees = (
    (feeRows.data ?? []) as {
      id: string;
      property_name: string;
      unit_label: string | null;
      agent_name: string;
      lease_signed_on: string;
      first_rent_cleared_on: string;
      fee_cents: number;
    }[]
  ).filter((f) => f.property_name !== "Automated test property");
  const rows = ((log.data ?? []) as MoneyRow[]).filter(
    (r) => r.property_name !== TEST_PLACE,
  );
  const rentRows = ((rent.data ?? []) as Rent[]).filter(
    (r) => r.property_name !== TEST_PLACE,
  );
  const owners = byOwner(rows);
  const pros = byPro(rows);
  const expected = rentRows.reduce(
    (n, r) => n + Number(r.expected_rent_cents),
    0,
  );

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Money</h2>
        <span className="text-[13px] text-text-2">
          Repair money, pro payouts and HBI fees.
        </span>
      </div>
      <div className="rounded-xl border border-warn px-3 py-2 text-xs font-bold text-warn">
        SAMPLE · test money only. No real money moves until real payments are
        turned on.
      </div>

      <MoneyLog rows={rows} />
      <JobBreakdown rows={jobBreakdown} />

      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[11px] font-bold tracking-[1.5px] text-text-2">PAYOUTS & FEES</h3>
          <span className="text-xs text-text-2">Breakdowns by owner, pro and leasing agent</span>
        </div>
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        <div className={card}>
          <Label>BY OWNER · REPAIRS</Label>
          {owners.length === 0 && (
            <span className="text-[13px] text-text-2">
              No repair money yet.
            </span>
          )}
          {owners.map((o) => (
            <div
              key={o.name}
              className="flex flex-col border-t border-border pt-1.5 text-[13px]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{o.name}</span>
                <span className="font-bold">{formatCents(o.paidIn)}</span>
              </div>
              <span className="text-xs text-text-2">
                {o.jobs} {o.jobs === 1 ? "job" : "jobs"} · HBI fees{" "}
                {formatCents(o.fees)}
                {o.refunds > 0 ? ` · refunded ${formatCents(o.refunds)}` : ""}
              </span>
            </div>
          ))}
        </div>

        <div className={card}>
          <Label>PAID TO PROS</Label>
          {pros.length === 0 && (
            <span className="text-[13px] text-text-2">No pro payouts yet.</span>
          )}
          {pros.map((p) => (
            <div
              key={p.name}
              className="flex items-baseline justify-between gap-3 border-t border-border pt-1.5 text-[13px]"
            >
              <span>
                <span className="font-bold">{p.name}</span>
                <span className="text-text-2">
                  {" "}
                  · {p.jobs} {p.jobs === 1 ? "job" : "jobs"}
                </span>
              </span>
              <span className="font-bold">{formatCents(p.paid)}</span>
            </div>
          ))}
          <span className="pt-1 text-xs text-text-2">
            Pros are 1099 contractors. A 1099 is needed at $2,000 or more in a
            year.
          </span>
        </div>

        <div className={card}>
          <Label>AGENT LEASING FEES · SAMPLE · RECORD ONLY</Label>
          {fees.length === 0 && (
            <span className="text-[13px] text-text-2">
              No units rented through showing agents yet.
            </span>
          )}
          {fees.slice(0, 20).map((f) => (
            <div
              key={f.id}
              className="flex flex-col border-t border-border pt-1.5 text-[13px]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{f.agent_name}</span>
                <span className="font-bold">{formatCents(f.fee_cents)}</span>
              </div>
              <span className="text-xs text-text-2">
                {[f.property_name, f.unit_label].filter(Boolean).join(" · ")} ·
                lease signed {shortDate(f.lease_signed_on + "T12:00:00Z")} ·
                first rent cleared{" "}
                {shortDate(f.first_rent_cleared_on + "T12:00:00Z")}
              </span>
            </div>
          ))}
          {fees.length > 0 && (
            <span className="text-[13px] font-bold">
              Total {formatCents(fees.reduce((t, f) => t + f.fee_cents, 0))}
            </span>
          )}
          <span className="pt-1 text-xs text-text-2">
            Agents are paid through HBI&apos;s broker, not this app. Agents are
            1099 contractors; a 1099 is needed at $2,000 or more in a year.
          </span>
        </div>
        </div>
      </section>

      <section className={card}>
        <Label>RENT · EXPECTED EACH MONTH</Label>
        <span className="text-xl font-extrabold">
          {formatCents(expected)}
        </span>
        {rentRows.map((r) => (
          <div
            key={r.property_id}
            className="flex items-baseline justify-between gap-3 border-t border-border pt-1.5 text-[13px]"
          >
            <span>
              <span className="font-bold">{r.property_name}</span>
              <span className="text-text-2">
                {" "}
                · {r.occupied} of {r.units} rented
              </span>
            </span>
            <span className="font-bold">
              {formatCents(Number(r.expected_rent_cents))}
            </span>
          </div>
        ))}
        <span className="pt-1 text-xs text-text-2">
          Rent is collected in {brand.rentSystem} for now, so paid and late
          rent, and owner rent payouts, are there. They move here if HBI Hub
          starts collecting rent.
        </span>
      </section>
    </div>
  );
}
