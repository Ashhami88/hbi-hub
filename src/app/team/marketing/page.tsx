import { Suspense } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  Filter,
  Handshake,
  Megaphone,
  Target,
  UserPlus,
} from "lucide-react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { MarketingNav } from "@/components/team/MarketingNav";
import { TaskCheck } from "@/components/team/MarketingForms";
import { loadMarketing } from "@/lib/marketing-data";
import { barPercent, channelBadge, dueLabel, fmt, shortDay, statusLabels } from "@/lib/marketing";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Marketing />
    </Suspense>
  );
}

const panel = "flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4";
const head = "flex items-center justify-between gap-2";
const title = "flex items-center gap-2 text-[16px] font-extrabold";
const link = "text-[12px] font-extrabold text-accent";

/** Marketing & Growth overview. Numbers come from real leads or from what the team typed in. */
async function Marketing() {
  const { user, blocked } = await guardTeamTab("marketing");
  if (!user) return blocked;
  const { campaigns, posts, tasks, summary: s } = await loadMarketing();
  const now = new Date();
  const n = (v: number | undefined) => (s ? String(v ?? 0) : "—");

  const live = campaigns.filter((c) => c.status !== "ended");
  const active = campaigns.filter((c) => c.status === "active");
  const reachTotal = campaigns.reduce((a, c) => a + c.reach, 0);
  const campLeads = campaigns.reduce((a, c) => a + c.leads, 0);
  const maxReach = Math.max(0, ...live.map((c) => c.reach));
  const rentalTotal = s ? s.leads_needs_person + s.leads_claimed + s.leads_nurturing + s.leads_showing + s.leads_closed : 0;
  const todayStr = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const upcoming = posts.filter((p) => p.post_date >= todayStr).slice(0, 5);
  const openTasks = tasks.filter((t) => !t.done).slice(0, 6);

  const tiles = [
    { label: "Rental leads waiting", v: n(s?.leads_needs_person), Icon: UserPlus, cls: "border-signal/50 from-signal/15", icon: "text-signal" },
    { label: "Showings booked", v: n(s?.leads_showing), Icon: Target, cls: "border-good/50 from-good/15", icon: "text-good-text" },
    { label: "Owner applications", v: n(s?.owner_waiting), Icon: Handshake, cls: "border-purple-400/50 from-purple-400/15", icon: "text-purple-300" },
    { label: "Active campaigns", v: campaigns.length ? String(active.length) : "—", Icon: Megaphone, cls: "border-accent/60 from-accent/15", icon: "text-accent" },
    { label: "Total reach", v: campaigns.length ? fmt(reachTotal) : "—", Icon: BarChart3, cls: "border-signal/50 from-signal/15", icon: "text-signal" },
  ];

  const funnel = [
    { label: "Needs a person", v: s?.leads_needs_person ?? 0, color: "from-blue-500 to-blue-600", w: 100 },
    { label: "Claimed", v: s?.leads_claimed ?? 0, color: "from-slate-500 to-slate-700", w: 90 },
    { label: "Being nurtured", v: s?.leads_nurturing ?? 0, color: "from-slate-600 to-slate-800", w: 80 },
    { label: "Showing booked", v: s?.leads_showing ?? 0, color: "from-amber-500/70 to-amber-700/60", w: 70 },
  ];

  const bars = [
    { label: "Reach", v: reachTotal, color: "bg-blue-500", note: campaigns.length ? "" : "—" },
    { label: "Campaign leads", v: campLeads, color: "bg-purple-500", note: "" },
    { label: "Rental leads", v: rentalTotal, color: "bg-amber-400", note: "" },
    { label: "Showings", v: s?.leads_showing ?? 0, color: "bg-green-400", note: "" },
  ];
  const maxBar = Math.max(1, ...bars.map((b) => b.v));

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex gap-3 pt-1">
        <span className="w-1 shrink-0 rounded-full bg-accent" />
        <div className="flex flex-col">
          <h1 className="text-[22px] leading-tight font-extrabold xl:text-[26px]">
            Marketing <span className="text-accent">&amp; Growth</span>
          </h1>
          <span className="text-[13px] text-text-2">Brand · Campaigns · Lead generation · Owner acquisition</span>
        </div>
      </div>
      <MarketingNav current="/team/marketing" />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        {tiles.map(({ label, v, Icon, cls, icon }) => (
          <div key={label} className={`glow flex items-center gap-3 rounded-2xl border bg-gradient-to-br to-surface px-3 py-3 ${cls}`}>
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-black/40 ${icon}`}>
              <Icon aria-hidden size={22} />
            </span>
            <span className="flex flex-col">
              <span className="text-[11px] text-text-2">{label}</span>
              <span className="text-[26px] leading-none font-extrabold">{v}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className={panel}>
          <div className={head}>
            <span className={title}><Megaphone aria-hidden size={18} className="text-accent" /> Active Campaigns</span>
            <Link href="/team/marketing/campaigns" className={link}>View all campaigns →</Link>
          </div>
          {live.length === 0 ? (
            <span className="text-[13px] text-text-2">
              No campaigns yet. <Link href="/team/marketing/campaigns" className="font-bold text-accent underline">Add one</Link>.
            </span>
          ) : (
            live.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center gap-3 border-t border-border/60 pt-2.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <Megaphone aria-hidden size={20} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px] font-extrabold">{c.name}</span>
                  {c.goal && <span className="truncate text-[12px] text-text-2">{c.goal}</span>}
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${c.status === "active" ? "border-good-text/60 bg-good/20 text-good-text" : "border-accent/60 bg-accent/15 text-accent"}`}>
                  {statusLabels[c.status]}
                </span>
                <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-white/10 sm:block">
                  <span className="block h-full rounded-full bg-signal" style={{ width: `${barPercent(c.reach, maxReach)}%` }} />
                </span>
                <span className="flex w-14 flex-col text-right"><span className="text-[13px] font-extrabold">{fmt(c.reach)}</span><span className="text-[10px] text-text-2">Reach</span></span>
                <span className="flex w-10 flex-col text-right"><span className="text-[13px] font-extrabold">{fmt(c.leads)}</span><span className="text-[10px] text-text-2">Leads</span></span>
              </div>
            ))
          )}
          {live.length > 0 && <span className="text-[11px] text-text-2">Reach and leads are entered by you.</span>}
        </section>

        <section className={panel}>
          <div className={head}>
            <span className={title}><Filter aria-hidden size={18} className="text-accent" /> Lead Pipeline</span>
            <Link href="/team/leads" className={link}>View leads →</Link>
          </div>
          {!s ? (
            <span className="text-[13px] text-text-2">No access to lead counts.</span>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              {funnel.map((f) => (
                <div
                  key={f.label}
                  style={{ width: `${f.w}%`, clipPath: "polygon(0 0, 100% 0, 96% 100%, 4% 100%)" }}
                  className={`flex items-center gap-4 bg-gradient-to-b px-5 py-3 ${f.color}`}
                >
                  <span className="w-8 text-[22px] leading-none font-extrabold">{f.v}</span>
                  <span className="text-[13px] font-bold">{f.label}</span>
                </div>
              ))}
              <span className="pt-1 text-[11px] text-text-2">Rental leads from Hemlane. Owner leads aren&apos;t tracked yet.</span>
            </div>
          )}
        </section>
      </div>

      <div className="grid items-start gap-3.5 lg:grid-cols-3">
        <section className={panel}>
          <div className={head}>
            <span className={title}><BarChart3 aria-hidden size={18} className="text-accent" /> Marketing Performance</span>
          </div>
          <div className="flex h-40 items-end gap-3 border-b border-border/60 pt-4">
            {bars.map((b) => (
              <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[12px] font-extrabold">{b.note || fmt(b.v)}</span>
                <div className={`w-full max-w-10 rounded-t ${b.color}`} style={{ height: `${b.v > 0 ? Math.max(4, (b.v / maxBar) * 100) : 2}%` }} />
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            {bars.map((b) => (<span key={b.label} className="flex-1 text-center text-[10px] text-text-2">{b.label}</span>))}
          </div>
          <span className="text-[11px] text-text-2">Reach and campaign leads are entered by you. Website visits need a connection we haven&apos;t set up.</span>
        </section>

        <section className={panel}>
          <div className={head}>
            <span className={title}><CheckSquare aria-hidden size={18} className="text-accent" /> Upcoming Marketing Tasks</span>
            <Link href="/team/marketing/tasks" className={link}>View all →</Link>
          </div>
          {openTasks.length === 0 ? (
            <span className="text-[13px] text-text-2">No open tasks.</span>
          ) : (
            openTasks.map((t) => (
              <div key={t.id} className="flex items-center gap-3 border-t border-border/60 pt-2">
                <TaskCheck id={t.id} done={t.done} />
                <span className="min-w-0 flex-1 truncate text-[13px]">{t.title}</span>
                {t.due && (
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${dueLabel(t.due, now) === "Today" || dueLabel(t.due, now) === "Overdue" ? "border-red-400/60 bg-red-400/15 text-red-300" : "border-border"}`}>
                    {dueLabel(t.due, now)}
                  </span>
                )}
              </div>
            ))
          )}
        </section>

        <section className={panel}>
          <div className={head}>
            <span className={title}><CalendarDays aria-hidden size={18} className="text-accent" /> Content Calendar</span>
            <Link href="/team/marketing/calendar" className={link}>View calendar →</Link>
          </div>
          {upcoming.length === 0 ? (
            <span className="text-[13px] text-text-2">No posts planned. Nothing posts anywhere from here.</span>
          ) : (
            upcoming.map((p) => {
              const b = channelBadge[p.channel] ?? channelBadge.other;
              return (
                <div key={p.id} className="flex items-center gap-3 border-t border-border/60 pt-2">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${b.cls}`}>{b.text}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{p.title}</span>
                  <span className="shrink-0 text-[12px] text-text-2">{shortDay(p.post_date)}</span>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
