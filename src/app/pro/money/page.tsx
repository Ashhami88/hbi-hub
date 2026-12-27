import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { getEarningsBreakdown, getMoneyTimeline } from "@/lib/pro-data";
import { formatCents } from "@/lib/money";
import { MoneyHistory } from "@/components/pro/MoneyHistory";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Money />
    </Suspense>
  );
}

async function Money() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const [lines, earn] = await Promise.all([
    getMoneyTimeline(user.id),
    getEarningsBreakdown(user.id),
  ]);
  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold">Money</h1>
        <p className="text-[13px] text-text-2">
          Every dollar, when it moved, and why.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          ["Paid this week", earn.paid_week_cents, "Mon to Sun, from your money log", true],
          ["Pending", earn.pending_cents, "Accepted or in 48-hour review. Not earned yet", false],
          ["Available", earn.available_cents, "Owner approved, payment not recorded yet", false],
          ["Paid, lifetime", earn.paid_cents, "Everything paid to you, all time", false],
        ].map(([label, cents, note, gold]) => (
          <div
            key={String(label)}
            className={`rise flex flex-col gap-1 rounded-2xl border bg-gradient-to-br from-accent/10 via-surface to-surface p-3 ${gold ? "border-accent glow" : "border-accent/40"}`}
          >
            <span className="text-xs text-text-2">{label}</span>
            <span className={`text-lg font-extrabold ${gold ? "text-accent" : ""}`}>
              {formatCents(Number(cents))}
            </span>
            <span className="text-[10px] leading-tight text-text-3">{note}</span>
          </div>
        ))}
      </div>
      <p className="text-xs leading-normal text-text-2">
        Pending covers jobs you accepted and jobs in the owner&apos;s 48-hour
        review. Money only counts as available after the owner approves.
      </p>
      <MoneyHistory lines={lines} />
    </div>
  );
}
