import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { shortDate } from "@/config/tenant";
import { getAgentData, placeOf } from "@/lib/agent-data";
import { formatCents } from "@/lib/money";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Fees />
    </Suspense>
  );
}

/** My leasing fees: recorded when a lease is signed. This app records fees; it doesn't pay them. */
async function Fees() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const data = await getAgentData();
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your fees. Please refresh.</p>;
  const { fees } = data;
  const total = fees.reduce((n, f) => n + f.fee_cents, 0);
  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold">My leasing fees</h1>
        <span className="text-[13px] text-text-2">Recorded when a unit you showed rents.</span>
      </div>
      <div className="flex flex-col gap-1 rounded-2xl border border-accent/60 bg-surface p-4">
        <span className="text-xs font-bold tracking-[1px] text-text-2">TOTAL RECORDED · SAMPLE</span>
        <span className="text-[30px] leading-none font-extrabold">{formatCents(total)}</span>
        <span className="text-xs text-text-2">
          {fees.length} {fees.length === 1 ? "fee" : "fees"}. Amounts are samples, not payments.
        </span>
      </div>
      {fees.length === 0 ? (
        <span className="text-[13px] text-text-2">
          No fees yet. When a unit you showed rents, HBI records your fee here.
        </span>
      ) : (
        <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface px-4">
          {fees.map((f) => (
            <div key={f.id} className="flex items-baseline justify-between gap-3 py-3 text-[13px]">
              <span>
                {placeOf(f)}
                <span className="block text-xs text-text-2">
                  Lease signed {shortDate(f.lease_signed_on + "T12:00:00Z")} · paid through HBI&apos;s broker
                </span>
              </span>
              <span className="shrink-0 font-bold">{formatCents(f.fee_cents)}</span>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs leading-snug text-text-3">
        Fees are paid after the lease is signed and first month&apos;s rent clears (sample). Licensed agents are paid
        through HBI&apos;s broker. You work as an independent contractor, so HBI does not withhold taxes and sends a
        1099 at $2,000 or more. Fees shown are samples.
      </p>
    </div>
  );
}
