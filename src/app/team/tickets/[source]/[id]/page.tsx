import { Suspense } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { Loading } from "@/components/SideGuard";
import { canWorkJobs, guardTeamTab } from "@/components/team/StaffOnly";
import { FlagTag, Waiting } from "@/components/team/TicketCard";
import { ResolveButton, RouteTicket, TicketButtons } from "@/components/team/TicketParts";
import { departmentLabel, departments } from "@/config/departments";
import { isTicketSource, type Ticket } from "@/lib/tickets";
import { createClient } from "@/lib/supabase/server";

export default function Page({ params }: PageProps<"/team/tickets/[source]/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={params} />
    </Suspense>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

async function Detail({
  params,
}: Pick<PageProps<"/team/tickets/[source]/[id]">, "params">) {
  const { user, blocked } = await guardTeamTab("tickets");
  if (!user) return blocked;
  const { source, id } = await params;
  const back = (
    <Link href="/team/tickets" className="text-[13px] font-bold text-text-2">
      ‹ All tickets
    </Link>
  );
  const db = await createClient();
  const [list, mine, handling] = await Promise.all([
    db.rpc("tickets_list"),
    db.rpc("my_departments"),
    db.from("ticket_handling").select("routed_at, claimed_at, escalated_at").eq("source", source).eq("source_id", id).maybeSingle(),
  ]);
  const t = isTicketSource(source)
    ? ((list.data ?? []) as Ticket[]).find((x) => x.source === source && x.source_id === id)
    : undefined;
  if (!t) {
    return (
      <div className="flex flex-col gap-3 pt-2">
        {back}
        <p className="rounded-2xl border border-border bg-surface p-4 text-[13px] text-text-2">
          This ticket is closed, or it belongs to a department you aren&apos;t in.
        </p>
      </div>
    );
  }
  const levels = (mine.data ?? []) as { id: string; level: string }[];
  const level = levels.find((d) => d.id === t.department_id)?.level;
  const canRoute = level === "lead" || level === "admin" || level === "full";
  const events = [
    { at: t.created_at, text: "Ticket sent" },
    ...(handling.data?.routed_at ? [{ at: handling.data.routed_at, text: "Sent to " + departmentLabel(t.department_id) }] : []),
    ...(handling.data?.claimed_at ? [{ at: handling.data.claimed_at, text: `Claimed by ${t.claimed_by_name || "a teammate"}` }] : []),
    ...(handling.data?.escalated_at ? [{ at: handling.data.escalated_at, text: "Escalated to Live Support" }] : []),
  ];

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      {back}
      <div className="flex flex-col gap-2">
        <h2 className="text-[22px] leading-tight font-extrabold">
          {t.ref} · {t.title}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-signal px-2.5 py-0.5 text-[10px] font-extrabold text-signal">
            {departmentLabel(t.department_id)}
          </span>
          <Waiting t={t} />
          <FlagTag flag={t.flag} />
        </div>
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 text-[13px]">
        <div className="flex justify-between gap-3"><span className="text-text-2">Place</span><span className="text-right font-semibold">{t.place ?? "—"}</span></div>
        <div className="flex justify-between gap-3"><span className="text-text-2">Sent</span><span className="font-semibold">{when(t.created_at)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-text-2">Status</span>
          <span className={`font-semibold ${t.claimed_by ? "text-good-text" : "text-warn"}`}>
            {t.claimed_by ? (t.claimed_by === user.id ? "You have this" : `Claimed by ${t.claimed_by_name || "a teammate"}`) : "Not claimed"}
          </span>
        </div>
        {t.source === "tenant_report" && canWorkJobs(user) && (
          <Link href={`/team/jobs#report-${t.source_id}`} className="pt-1 text-[13px] font-bold text-accent">
            Open the report in Jobs ›
          </Link>
        )}
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[11px] font-bold tracking-[1px] text-text-2">ROUTING</span>
        <TicketButtons source={t.source} id={t.source_id} claimed={!!t.claimed_by} showEscalate={t.department_id !== "people_support"} />
        {t.department_id === "people_support" && t.claimed_by && (t.claimed_by === user.id || canRoute) && (
          <ResolveButton source={t.source} id={t.source_id} wide />
        )}
        {canRoute && (
          <RouteTicket
            source={t.source}
            id={t.source_id}
            current={t.department_id}
            options={departments.map((d) => ({ id: d.id, name: d.label }))}
          />
        )}
        <span className="text-[11px] leading-relaxed text-text-3">
          First person to claim it owns it. Only people in this department can claim. Every
          claim, route and escalation is logged.
        </span>
      </div>
      {t.department_id === "people_support" && t.escalated_at && (
        <div className="flex items-center gap-2 rounded-2xl border border-warn p-3.5 text-[13px] font-semibold text-warn">
          <Flag aria-hidden size={16} /> In Live Support &amp; Escalations
        </div>
      )}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[11px] font-bold tracking-[1px] text-text-2">HISTORY</span>
        {events.map((e, i) => (
          <div key={i} className="flex gap-2.5">
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
            <div className="flex flex-col"><span className="text-[13px]">{e.text}</span><span className="text-[11px] text-text-3">{when(e.at)}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
