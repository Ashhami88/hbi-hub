import Link from "next/link";
import { CalendarDays, ChevronRight, FileCheck2, Ticket, Wrench } from "lucide-react";
import { RefNo } from "@/components/RefNo";
import type { OwnerTicket, OwnerTicketStatus } from "@/lib/owner-tickets";

const box = "rounded-2xl border border-border bg-surface";

const chip: Record<OwnerTicketStatus, string> = {
  "Needs you": "bg-accent text-bg",
  "In progress": "bg-signal/20 text-signal",
  Waiting: "bg-warn/20 text-warn",
  Done: "bg-good/20 text-good-text",
};

/**
 * Computers only: four tiles across the top of the Owner home. Every number is a
 * real count; Upcoming Events stays a dash until rent is connected, like the phone strip.
 */
export function DesktopTiles({
  openTickets,
  inProgress,
  events,
  needsApproval,
}: {
  openTickets: number;
  inProgress: number;
  events: string;
  needsApproval: number;
}) {
  const tiles = [
    { Icon: Ticket, label: "Open Tickets", value: String(openTickets), href: "/owner/tickets", tone: "border-signal/60 text-signal" },
    { Icon: Wrench, label: "Repairs in Progress", value: String(inProgress), href: "/owner/requests", tone: "border-good/50 text-good-text" },
    { Icon: CalendarDays, label: "Upcoming Events", value: events, href: "/owner/properties", tone: "border-border text-accent" },
    { Icon: FileCheck2, label: "Needs Your Approval", value: String(needsApproval), href: "/owner/requests", tone: needsApproval > 0 ? "border-accent/70 text-accent" : "border-border text-text-2" },
  ];
  return (
    <div className="hidden grid-cols-4 gap-2.5 lg:grid">
      {tiles.map(({ Icon, label, value, href, tone }) => (
        <Link key={label} href={href} className={`flex items-center gap-3 rounded-2xl border bg-surface p-3 ${tone.split(" ")[0]}`}>
          <Icon aria-hidden size={26} className={tone.split(" ")[1]} />
          <span className="flex flex-col gap-0.5">
            <span className="text-[12px] leading-tight font-bold text-text">{label}</span>
            <span className="text-[24px] leading-none font-extrabold">{value}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Right column on computers: the two newest open tickets, with View All. */
export function MyTicketsPanel({ tickets }: { tickets: OwnerTicket[] }) {
  const top = tickets.filter((t) => t.status !== "Done").slice(0, 2);
  return (
    <section className={`${box} flex flex-col gap-3 p-4`}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[17px] font-extrabold">
          <Ticket aria-hidden size={20} className="text-accent" /> My Tickets
        </span>
        <Link href="/owner/tickets" className="text-[13px] font-bold text-accent">
          View All ›
        </Link>
      </div>
      {top.length === 0 ? (
        <p className="text-[13px] text-text-2">No open tickets.</p>
      ) : (
        top.map((t) => {
          const body = (
            <>
              <RefNo value={t.ref} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-bold">{t.title}</span>
                <span className="truncate text-[12px] text-text-2">{t.place}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${chip[t.status]}`}>{t.status}</span>
              {t.href && <ChevronRight aria-hidden size={16} className="shrink-0 text-text-2" />}
            </>
          );
          const cls = "flex items-center gap-2.5 rounded-xl border border-border bg-bg/40 p-3";
          return t.href ? (
            <Link key={t.key} href={t.href} className={cls}>
              {body}
            </Link>
          ) : (
            <div key={t.key} className={cls}>
              {body}
            </div>
          );
        })
      )}
    </section>
  );
}
