import { Suspense } from "react";
import { formatCents } from "@/lib/money";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { RefNo } from "@/components/RefNo";
import { getOwnerJobs, getOwnerTenantReports } from "@/lib/owner-data";
import {
  buildOwnerTickets,
  ownerTicketCounts,
  type OwnerTicket,
  type OwnerTicketStatus,
} from "@/lib/owner-tickets";
import { ago } from "@/lib/requests";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Tickets />
    </Suspense>
  );
}

const chip: Record<OwnerTicketStatus, string> = {
  "Needs you": "bg-accent text-bg",
  "In progress": "bg-signal/20 text-signal",
  Waiting: "bg-warn/20 text-warn",
  Done: "bg-good/20 text-good-text",
};

/** Owner Tickets: repair requests and tenant problems on their properties. Read only. */
async function Tickets() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [jobs, reports] = await Promise.all([getOwnerJobs(), getOwnerTenantReports()]);
  const list = buildOwnerTickets(jobs, reports);
  const c = ownerTicketCounts(list);
  const now = new Date();

  const tiles: { label: string; n: number; hot?: boolean }[] = [
    { label: "Open", n: c.open },
    { label: "Needs you", n: c.needsYou, hot: c.needsYou > 0 },
    { label: "In progress", n: c.inProgress },
    { label: "Done", n: c.done },
  ];

  return (
    <div className="flex flex-col gap-5 pt-2">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-extrabold tracking-[0.2em] text-accent">TICKETS</span>
          <h1 className="text-[28px] leading-tight font-extrabold">
            Your <em className="text-accent">tickets</em>
          </h1>
          <span className="text-[12px] text-text-2">
            Repair requests and problems tenants reported on your properties.
          </span>
        </div>
        <Link href="/owner/request" className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[14px] font-extrabold text-bg">
          <Plus aria-hidden size={16} strokeWidth={3} /> New
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`flex flex-col items-center gap-1 rounded-2xl border bg-surface px-1 py-3 text-center ${t.hot ? "border-accent/70" : "border-border"}`}>
            <span className={`text-[22px] leading-none font-extrabold ${t.hot ? "text-accent" : ""}`}>{t.n}</span>
            <span className="text-[11px] leading-tight text-text-2">{t.label}</span>
          </div>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-6 text-center">
          <span className="text-[15px] font-extrabold">No tickets yet</span>
          <span className="text-[13px] text-text-2">Send a repair request and it shows up here.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((t) => (
            <li key={t.key}>
              <Row t={t} ago={ago(t.at, now)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ t, ago: when }: { t: OwnerTicket; ago: string }) {
  const body = (
    <>
      <RefNo value={t.ref} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-extrabold">{t.title}</span>
        <span className="truncate text-[12px] text-text-2">
          {t.place}
          {t.place ? " · " : ""}
          {when}
        </span>
        {t.cost && (
          <span className="truncate text-[12px] text-text-2">
            Pro {formatCents(t.cost.proCents)} + HBI fee {formatCents(t.cost.feeCents)} ({t.cost.feePercent}%){" "}
            <span className="font-extrabold text-accent">= {formatCents(t.cost.totalCents)}</span>
          </span>
        )}
      </span>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${chip[t.status]}`}>{t.status}</span>
      {t.href && <ChevronRight aria-hidden size={18} className="shrink-0 text-text-2" />}
    </>
  );
  const cls = "flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5";
  return t.href ? (
    <Link href={t.href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
