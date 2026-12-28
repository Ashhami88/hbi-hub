import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Headset, UserX } from "lucide-react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { LiveCard } from "@/components/team/TicketCard";
import {
  liveFilters,
  oldestMinutes,
  parseLiveFilter,
  waitText,
  type ResolvedTicket,
  type Ticket,
} from "@/lib/tickets";
import { createClient } from "@/lib/supabase/server";

export default function Page({ searchParams }: PageProps<"/team/live">) {
  return (
    <Suspense fallback={<Loading />}>
      <Live searchParams={searchParams} />
    </Suspense>
  );
}

function Tile({ label, value, Icon, tone }: { label: string; value: string | number; Icon: typeof Headset; tone?: "warn" | "accent" }) {
  const color = tone === "warn" ? "text-warn" : tone === "accent" ? "text-accent" : "text-text";
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-3.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[1px] text-text-2">
        <Icon aria-hidden size={14} className={color} /> {label}
      </span>
      <span className={`text-[26px] leading-none font-extrabold ${color}`}>{value}</span>
    </div>
  );
}

/** Live Support & Escalations: tickets sent up by hand, or unclaimed for 4 hours. */
async function Live({ searchParams }: Pick<PageProps<"/team/live">, "searchParams">) {
  const { user, blocked } = await guardTeamTab("live");
  if (!user) return blocked;
  const sp = await searchParams;
  const filter = parseLiveFilter(sp.f);

  const db = await createClient();
  const [list, done, mine] = await Promise.all([
    db.rpc("tickets_list", { p_department: "people_support" }),
    db.rpc("tickets_resolved_today"),
    db.rpc("my_departments"),
  ]);
  const waiting = (list.data ?? []) as Ticket[];
  const resolved = (done.data ?? []) as ResolvedTicket[];
  const level = ((mine.data ?? []) as { id: string; level: string }[]).find((d) => d.id === "people_support")?.level;
  const canResolveAny = user.fullAccess || user.teamRole === "admin" || level === "lead";
  const shown = filter === "mine" ? waiting.filter((t) => t.claimed_by === user.id) : waiting;
  const oldest = oldestMinutes(waiting);

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-[3px]">
        <h2 className="text-[22px] font-extrabold">Live Support &amp; Escalations</h2>
        <span className="text-[13px] text-text-2">
          Tickets sent up by hand, plus anything nobody claimed for over 4 hours.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label="WAITING" value={waiting.length} Icon={Headset} tone="warn" />
        <Tile label="UNCLAIMED" value={waiting.filter((t) => !t.claimed_by).length} Icon={UserX} tone="accent" />
        <Tile label="OLDEST" value={oldest ? waitText(oldest) : "—"} Icon={Clock} tone="warn" />
        <Tile label="RESOLVED TODAY" value={resolved.length} Icon={CheckCircle2} />
      </div>
      <nav aria-label="Live Support filters" className="flex flex-wrap gap-1.5">
        {liveFilters.map((f) => (
          <Link
            key={f.id}
            href={`/team/live?f=${f.id}`}
            aria-current={f.id === filter ? "page" : undefined}
            className={`flex h-9 items-center rounded-full border px-3.5 text-xs font-bold ${
              f.id === filter ? "border-accent bg-accent text-bg" : "border-border bg-surface text-text"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {filter === "resolved" ? (
        resolved.length === 0 ? (
          <p className="rounded-2xl border border-border bg-surface p-4 text-[13px] text-text-2">
            Nothing resolved yet today.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start">
            {resolved.map((r) => (
              <div key={`${r.source}-${r.source_id}`} className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-3.5">
                <span className="text-[15px] font-bold">
                  {r.ref} · {r.title}
                </span>
                {r.place && <span className="text-[13px] text-text-2">{r.place}</span>}
                <span className="flex items-center gap-1.5 text-xs text-text-2">
                  <CheckCircle2 aria-hidden size={14} className="text-good-text" />
                  Resolved by <b className="text-text">{r.resolved_by_name || "a teammate"}</b>
                </span>
              </div>
            ))}
          </div>
        )
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-4 text-[13px] text-text-2">
          {waiting.length === 0 ? "Nothing waiting in Live Support." : "Nothing here is yours yet."}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start">
          {shown.map((t) => (
            <LiveCard key={`${t.source}-${t.source_id}`} t={t} me={user.id} canResolveAny={canResolveAny} />
          ))}
        </div>
      )}
      <span className="pb-4 text-xs leading-relaxed text-text-3">
        Resolving closes the ticket here and logs who did it and when. The repair or case itself is not changed.
      </span>
    </div>
  );
}
