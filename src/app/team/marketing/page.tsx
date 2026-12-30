import { Suspense } from "react";
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  Filter,
  Handshake,
  Megaphone,
  Target,
  UserPlus,
  Users,
} from "lucide-react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Marketing />
    </Suspense>
  );
}

type Summary = {
  leads_needs_person: number;
  leads_claimed: number;
  leads_nurturing: number;
  leads_showing: number;
  leads_closed: number;
  owner_waiting: number;
  owner_approved: number;
};

/** A panel with a plain "nothing here yet" message. No made-up numbers. */
function Empty({ title, Icon, note }: { title: string; Icon: typeof Megaphone; note: string }) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4">
      <span className="flex items-center gap-2 text-[16px] font-extrabold">
        <Icon aria-hidden size={18} className="text-accent" /> {title}
      </span>
      <span className="text-[13px] text-text-2">{note}</span>
      <span className="text-[12px] font-bold text-text-2">Not tracked yet</span>
    </section>
  );
}

/** Marketing & Growth overview. Only real counts; anything we don't track yet says so. */
async function Marketing() {
  const { user, blocked } = await guardTeamTab("marketing");
  if (!user) return blocked;
  const db = await createClient();
  const { data } = await db.rpc("marketing_summary");
  const s = (data ?? null) as Summary | null;
  const n = (v: number | undefined) => (s ? String(v ?? 0) : "—");

  const tiles = [
    { label: "Rental leads waiting", v: n(s?.leads_needs_person), Icon: UserPlus, cls: "border-signal/40 from-signal/10", icon: "text-signal" },
    { label: "Showings booked", v: n(s?.leads_showing), Icon: Target, cls: "border-good-text/40 from-good-text/10", icon: "text-good-text" },
    { label: "Owner applications", v: n(s?.owner_waiting), Icon: Handshake, cls: "border-accent/40 from-accent/10", icon: "text-accent" },
    { label: "Active campaigns", v: "—", Icon: Megaphone, cls: "border-accent/40 from-accent/10", icon: "text-accent" },
    { label: "Total reach", v: "—", Icon: BarChart3, cls: "border-signal/40 from-signal/10", icon: "text-signal" },
  ];

  const funnel = [
    { label: "Needs a person", v: s?.leads_needs_person },
    { label: "Claimed", v: s?.leads_claimed },
    { label: "Being nurtured", v: s?.leads_nurturing },
    { label: "Showing booked", v: s?.leads_showing },
  ];
  const widths = ["w-full", "w-[88%]", "w-[76%]", "w-[64%]"];

  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <div className="flex gap-3 pt-1">
        <span className="w-1 shrink-0 rounded-full bg-accent" />
        <div className="flex flex-col">
          <h1 className="text-[22px] leading-tight font-extrabold xl:text-[26px]">
            Marketing <span className="text-accent">&amp; Growth</span>
          </h1>
          <span className="text-[13px] text-text-2">
            Brand · Campaigns · Lead generation · Owner acquisition
          </span>
        </div>
      </div>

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

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Empty
          title="Active Campaigns"
          Icon={Megaphone}
          note="Campaigns, reach and leads per campaign will show here once we start tracking them."
        />
        <section className="flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/5 to-surface p-4">
          <span className="flex items-center gap-2 text-[16px] font-extrabold">
            <Filter aria-hidden size={18} className="text-accent" /> Lead Pipeline
          </span>
          {!s ? (
            <span className="text-[13px] text-text-2">No access to lead counts.</span>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              {funnel.map((f, i) => (
                <div
                  key={f.label}
                  className={`${widths[i]} flex items-center gap-3 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2.5`}
                >
                  <span className="w-8 text-[20px] font-extrabold">{f.v ?? 0}</span>
                  <span className="text-[13px] font-bold">{f.label}</span>
                </div>
              ))}
              <span className="pt-1 text-[11px] text-text-2">
                Rental leads from Hemlane. Owner leads aren&apos;t tracked yet.
              </span>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-3">
        <Empty title="Marketing Performance" Icon={BarChart3} note="Reach, website visits and conversions need a connection we haven't set up." />
        <Empty title="Upcoming Marketing Tasks" Icon={CheckSquare} note="A task list for the marketing team comes in the next phase." />
        <Empty title="Content Calendar" Icon={CalendarDays} note="Planned posts and dates come in the next phase. Nothing posts anywhere from here." />
      </div>
      {s && (
        <span className="flex items-center gap-2 text-[12px] text-text-2">
          <Users aria-hidden size={14} /> Owner applications approved so far: {s.owner_approved}
        </span>
      )}
    </div>
  );
}
