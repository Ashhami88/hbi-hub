import { Suspense } from "react";
import { Loading, guardSide } from "@/components/SideGuard";
import { getEarningsBreakdown, getMoneyTimeline, type MoneyLine } from "@/lib/pro-data";
import { formatCents } from "@/lib/money";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Money />
    </Suspense>
  );
}

const dot: Record<MoneyLine["kind"], string> = {
  paid: "bg-good",
  trip_fee: "bg-good",
  review: "bg-warn",
  refunded: "bg-text-3",
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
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
            className={`flex flex-col gap-1 rounded-2xl border bg-surface p-3 ${gold ? "border-accent" : "border-border"}`}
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
      {lines.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-center text-sm text-text-2">
          Nothing here yet. When you finish a job, it shows up here from
          review to paid.
        </div>
      ) : (
        <ol className="flex flex-col" aria-label="Money timeline">
          {lines.map((l) => (
            <li
              key={l.key}
              className="flex items-start gap-3 border-t border-border py-3"
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 size-2 shrink-0 rounded-full ${dot[l.kind]}`}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-bold">{l.title}</span>
                <span className="text-xs text-text-2">
                  {l.note ? `${l.note} · ` : ""}
                  {when(l.at)}
                </span>
              </span>
              <span
                className={`text-[15px] font-extrabold ${l.kind === "review" ? "" : "text-good-text"}`}
              >
                {l.kind === "review" ? "" : "+"}
                {formatCents(l.amount_cents)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
