import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { RefNo } from "@/components/RefNo";
import { getMyJobs, getMyProblems } from "@/lib/pro-data";
import { buildProTickets, proTicketCounts, type ProTicketStatus } from "@/lib/pro-tickets";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Tickets />
    </Suspense>
  );
}

const chip: Record<ProTicketStatus, string> = {
  "Needs you": "bg-accent text-bg",
  "In progress": "bg-signal/20 text-signal",
  Waiting: "bg-warn/20 text-warn",
  Done: "bg-good/20 text-good-text",
};

/** Pro Tickets: their jobs and problems owners reported on their work. Read only. */
async function Tickets() {
  const { user, blocked } = await guardSide("pro");
  if (!user) return blocked;
  const [jobs, problems] = await Promise.all([getMyJobs(user.id), getMyProblems()]);
  const list = buildProTickets(jobs, problems);
  const c = proTicketCounts(list);
  const tiles = [
    { label: "Open", n: c.open },
    { label: "Needs you", n: c.needsYou, hot: c.needsYou > 0 },
    { label: "In progress", n: c.inProgress },
    { label: "Done", n: c.done },
  ];
  return (
    <div className="flex flex-col gap-5 pt-2">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-extrabold tracking-[0.2em] text-accent">TICKETS</span>
        <h1 className="text-[28px] leading-tight font-extrabold">
          Your <em className="text-accent">tickets</em>
        </h1>
        <span className="text-[12px] text-text-2">Your jobs and problems owners reported on your work.</span>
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
          <span className="text-[13px] text-text-2">Accept a job and it shows up here.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((t) => (
            <li key={t.key}>
              <Link href={t.href} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3.5">
                <RefNo value={t.ref} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-extrabold">{t.title}</span>
                  <span className="truncate text-[12px] text-text-2">{t.detail}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${chip[t.status]}`}>{t.status}</span>
                <ChevronRight aria-hidden size={18} className="shrink-0 text-text-2" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
