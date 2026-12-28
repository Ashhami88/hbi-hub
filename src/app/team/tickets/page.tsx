import { Suspense } from "react";
import Link from "next/link";
import { Clock, Flag, Ticket as TicketIcon, UserX } from "lucide-react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { TicketCard } from "@/components/team/TicketCard";
import { TicketDepartmentSelect } from "@/components/team/TicketParts";
import { departments } from "@/config/departments";
import {
  applyFilter,
  parseFilter,
  ticketCounts,
  ticketFilters,
  type Ticket,
} from "@/lib/tickets";
import { createClient } from "@/lib/supabase/server";

export default function Page({ searchParams }: PageProps<"/team/tickets">) {
  return (
    <Suspense fallback={<Loading />}>
      <Tickets searchParams={searchParams} />
    </Suspense>
  );
}

function Metric({
  label,
  value,
  Icon,
  tone,
}: {
  label: string;
  value: number;
  Icon: typeof TicketIcon;
  tone?: "warn" | "accent";
}) {
  const color = tone === "warn" ? "text-warn" : tone === "accent" ? "text-accent" : "text-text";
  return (
    <div
      className={`flex flex-col gap-1 rounded-2xl border bg-surface p-3.5 ${tone === "warn" && value > 0 ? "border-warn" : "border-border"}`}
    >
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[1px] text-text-2">
        <Icon aria-hidden size={14} className={color} /> {label}
      </span>
      <span className={`text-[26px] leading-none font-extrabold ${color}`}>{value}</span>
    </div>
  );
}

/** Tickets Center: what people have asked HBI for, who has it, and how long it has waited. */
async function Tickets({
  searchParams,
}: Pick<PageProps<"/team/tickets">, "searchParams">) {
  const { user, blocked } = await guardTeamTab("tickets");
  if (!user) return blocked;
  const sp = await searchParams;
  const filter = parseFilter(sp.f);
  const wanted = typeof sp.dept === "string" ? sp.dept : "";
  const dept = departments.some((d) => d.id === wanted) ? wanted : "";

  const db = await createClient();
  const [list, mine] = await Promise.all([
    db.rpc("tickets_list", { p_department: dept || null }),
    db.rpc("my_departments"),
  ]);
  const all = (list.data ?? []) as Ticket[];
  const counts = ticketCounts(all);
  const shown = applyFilter(all, filter, user.id);
  const options = ((mine.data ?? []) as { id: string; name: string }[]).map((d) => ({
    id: d.id,
    name: d.name,
  }));
  const href = (f: string) => `/team/tickets?f=${f}${dept ? `&dept=${dept}` : ""}`;

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex flex-col gap-[3px]">
        <h2 className="text-[22px] font-extrabold">Tickets</h2>
        <span className="text-[13px] text-text-2">
          Everything people have asked HBI for, who has it, and how long it has waited.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Metric label="OPEN" value={counts.open} Icon={TicketIcon} />
        <Metric label="UNCLAIMED" value={counts.unclaimed} Icon={UserX} tone="accent" />
        <Metric label="OVER 1 HOUR" value={counts.late} Icon={Clock} tone="warn" />
        <Metric label="ESCALATING" value={counts.escalating} Icon={Flag} tone="warn" />
      </div>
      <div className="lg:max-w-[320px]">
        <TicketDepartmentSelect options={options} value={dept} />
      </div>
      <nav aria-label="Ticket filters" className="flex flex-wrap gap-1.5">
        {ticketFilters.map((f) => (
          <Link
            key={f.id}
            href={href(f.id)}
            aria-current={f.id === filter ? "page" : undefined}
            className={`flex h-9 items-center rounded-full border px-3.5 text-xs font-bold ${
              f.id === filter
                ? "border-accent bg-accent text-bg"
                : "border-border bg-surface text-text"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-4 text-[13px] text-text-2">
          {all.length === 0 ? "No open tickets. Nice." : "No tickets match this filter."}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start">
          {shown.map((t) => (
            <TicketCard key={`${t.source}-${t.source_id}`} t={t} me={user.id} />
          ))}
        </div>
      )}
      <span className="pb-4 text-xs leading-relaxed text-text-3">
        Over 1 hour shows LATE. Over 4 hours shows ESCALATING and also lands in Live Support
        &amp; Escalations.
      </span>
    </div>
  );
}
