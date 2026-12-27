import { Suspense } from "react";
import Link from "next/link";
import { Coins, Home, Landmark, Wallet } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { shortDate } from "@/config/tenant";
import { getAgentData, placeOf } from "@/lib/agent-data";
import { formatCents } from "@/lib/money";

export default function Page(props: PageProps<"/agent/fees">) {
  return (
    <Suspense fallback={<Loading />}>
      <Fees searchParams={props.searchParams} />
    </Suspense>
  );
}

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "transactions", label: "Transactions" },
  { id: "payouts", label: "Payouts" },
] as const;
type Tab = (typeof tabs)[number]["id"];
const box = "rounded-2xl border border-border bg-surface";

/** My leasing fees: recorded when a lease is signed. This app records fees; HBI's broker pays them. */
async function Fees({ searchParams }: { searchParams: PageProps<"/agent/fees">["searchParams"] }) {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const data = await getAgentData();
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your fees. Please refresh.</p>;
  const sp = await searchParams;
  const tab: Tab = sp.tab === "overview" || sp.tab === "payouts" ? sp.tab : "transactions";
  const { fees } = data;
  const total = fees.reduce((n, f) => n + f.fee_cents, 0);
  const sorted = [...fees].sort((a, b) => b.lease_signed_on.localeCompare(a.lease_signed_on));
  return (
    <div className="flex flex-col gap-4 pt-1">
      <div className="rise relative -mx-5 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]" style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-bg/10" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex flex-col gap-1 px-5 py-6">
          <h1 className="text-[28px] leading-none font-extrabold">Fees</h1>
          <span className="text-[13px] text-text-2">Recorded when a unit you showed rents.</span>
        </div>
      </div>

      <nav aria-label="Fees sections" className="grid grid-cols-3 gap-1 rounded-full border border-border bg-surface p-1">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/agent/fees?tab=${t.id}`}
            scroll={false}
            aria-current={t.id === tab ? "page" : undefined}
            className={`flex h-11 items-center justify-center rounded-full text-[14px] font-extrabold ${t.id === tab ? "bg-accent text-bg shadow-[0_0_14px_color-mix(in_srgb,var(--accent)_50%,transparent)]" : ""}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="rise flex flex-col gap-3">
          <div className="flex flex-col gap-1 rounded-2xl border border-accent/60 bg-gradient-to-br from-accent/15 to-surface p-4">
            <span className="text-xs font-bold tracking-[1px] text-text-2">TOTAL RECORDED · SAMPLE</span>
            <span className="text-[34px] leading-none font-extrabold">{formatCents(total)}</span>
            <span className="text-xs text-text-2">
              {fees.length} {fees.length === 1 ? "lease fee" : "lease fees"}. Amounts are samples, not payments.
            </span>
          </div>
        </div>
      )}

      {tab === "transactions" && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Recent Transactions</h2>
          {sorted.length === 0 ? (
            <span className="text-[13px] text-text-2">No fees yet. When a unit you showed rents, HBI records your fee here.</span>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {sorted.map((f, i) => (
                <li
                  key={f.id}
                  className="rise flex items-center gap-3 rounded-2xl border border-accent/40 bg-gradient-to-br from-surface-2 to-surface p-3.5"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <Home aria-hidden size={28} className="shrink-0 text-accent" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[16px] font-extrabold">Lease Closed</span>
                    <span className="truncate text-[13px] text-text-2">{placeOf(f)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="text-xs text-text-2">{shortDate(f.lease_signed_on + "T12:00:00Z")}</span>
                    <span className="text-[17px] font-extrabold text-good-text">+ {formatCents(f.fee_cents)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "payouts" && (
        <div className={`${box} rise flex flex-col gap-2 p-4`}>
          <Landmark aria-hidden size={26} className="text-accent" />
          <span className="text-[16px] font-extrabold">Payouts come through HBI&apos;s broker</span>
          <span className="text-[13px] text-text-2">
            Fees are paid after the lease is signed and first month&apos;s rent clears. This app records fees; it doesn&apos;t pay them, so there&apos;s no payout button yet. Payout history is coming soon.
          </span>
        </div>
      )}

      <section className="rise flex flex-col gap-2 rounded-2xl border border-signal/60 bg-gradient-to-br from-signal/10 to-surface p-4 shadow-[0_0_16px_color-mix(in_srgb,var(--signal)_22%,transparent)]">
        <h2 className="flex items-center gap-2 text-[17px] font-extrabold">
          <Wallet aria-hidden size={22} className="text-accent" /> Fee Summary
        </h2>
        <dl className="flex flex-col divide-y divide-border text-[14px]">
          <div className="flex justify-between py-2.5"><dt>Lease fees recorded</dt><dd className="font-extrabold">{fees.length}</dd></div>
          <div className="flex justify-between py-2.5"><dt className="flex items-center gap-1.5"><Coins aria-hidden size={15} /> Total (SAMPLE)</dt><dd className="font-extrabold text-good-text">{formatCents(total)}</dd></div>
        </dl>
        <span className="text-xs text-text-3">Pending and paid amounts will show here once HBI records payouts.</span>
      </section>

      <p className="text-xs leading-snug text-text-3">
        Licensed agents are paid through HBI&apos;s broker. You work as an independent contractor, so HBI does not withhold taxes and sends a 1099 at $2,000 or more. Fees shown are samples.
      </p>
    </div>
  );
}
