import Link from "next/link";
import { CheckCircle2, Clock, ListChecks, Scale, Wrench } from "lucide-react";
import { departmentLabel } from "@/config/departments";
import { waitText, type Ticket } from "@/lib/tickets";
import { ResolveButton, TicketButtons } from "./TicketParts";

const icon = { tenant_report: Wrench, problem_report: Scale, followup_task: ListChecks } as const;

export function FlagTag({ flag }: { flag: Ticket["flag"] }) {
  if (!flag) return null;
  const esc = flag === "escalating";
  return (
    <span
      className={`rounded-full border border-warn px-2.5 py-0.5 text-[10px] font-extrabold ${esc ? "bg-warn text-bg" : "text-warn"}`}
    >
      {esc ? "ESCALATING" : "LATE"}
    </span>
  );
}

export function Waiting({ t }: { t: Ticket }) {
  return (
    <span
      className={`flex items-center gap-1.5 text-xs font-bold ${t.flag ? "text-warn" : "text-text-2"}`}
    >
      <Clock aria-hidden size={14} /> Waiting {waitText(t.waiting_minutes)}
    </span>
  );
}

/** One ticket in the list: the colored edge says how long it has waited. */
export function TicketCard({ t, me }: { t: Ticket; me: string }) {
  const Icon = icon[t.source];
  const mine = t.claimed_by === me;
  return (
    <div className="flex overflow-hidden rounded-2xl border border-border bg-surface">
      <span aria-hidden className={`w-1 shrink-0 ${t.flag ? "bg-warn" : "bg-accent"}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
        <Link
          href={`/team/tickets/${t.source}/${t.source_id}`}
          className="flex items-start gap-2.5"
        >
          <Icon aria-hidden size={20} className="mt-0.5 shrink-0 text-accent" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] leading-snug font-bold">
              {t.ref} · {t.title}
            </span>
            {t.place && <span className="text-[13px] text-text-2">{t.place}</span>}
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-signal px-2.5 py-0.5 text-[10px] font-extrabold text-signal">
            {departmentLabel(t.department_id)}
          </span>
          <Waiting t={t} />
          <FlagTag flag={t.flag} />
        </div>
        {t.claimed_by ? (
          <span className="flex items-center gap-1.5 text-xs text-text-2">
            <CheckCircle2 aria-hidden size={15} className="text-good-text" />
            {mine ? (
              <b className="text-text">You have this</b>
            ) : (
              <>
                Claimed by <b className="text-text">{t.claimed_by_name || "a teammate"}</b>
              </>
            )}
          </span>
        ) : (
          <TicketButtons source={t.source} id={t.source_id} claimed={false} />
        )}
      </div>
    </div>
  );
}

/** A ticket in the Live Support queue: says how it got here, and can be resolved. */
export function LiveCard({ t, me, canResolveAny }: { t: Ticket; me: string; canResolveAny: boolean }) {
  const Icon = icon[t.source];
  const mine = t.claimed_by === me;
  return (
    <div className="flex overflow-hidden rounded-2xl border border-border bg-surface">
      <span aria-hidden className="w-1 shrink-0 bg-warn" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
        <Link href={`/team/tickets/${t.source}/${t.source_id}`} className="flex items-start gap-2.5">
          <Icon aria-hidden size={20} className="mt-0.5 shrink-0 text-accent" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] leading-snug font-bold">
              {t.ref} · {t.title}
            </span>
            {t.place && <span className="text-[13px] text-text-2">{t.place}</span>}
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border border-warn px-2.5 py-0.5 text-[10px] font-extrabold ${t.how === "auto" ? "bg-warn text-bg" : "text-accent border-accent"}`}
          >
            {t.how === "auto" ? "AUTO-MOVED AT 4 HOURS" : "SENT UP BY HAND"}
          </span>
          <Waiting t={t} />
        </div>
        {!t.claimed_by ? (
          <TicketButtons source={t.source} id={t.source_id} claimed={false} />
        ) : (
          <div className="flex items-center gap-2">
            <span className="flex flex-1 items-center gap-1.5 text-xs text-text-2">
              <CheckCircle2 aria-hidden size={15} className="text-good-text" />
              {mine ? (
                <b className="text-text">You have this</b>
              ) : (
                <>
                  Claimed by <b className="text-text">{t.claimed_by_name || "a teammate"}</b>
                </>
              )}
            </span>
            {(mine || canResolveAny) && <ResolveButton source={t.source} id={t.source_id} />}
          </div>
        )}
      </div>
    </div>
  );
}
