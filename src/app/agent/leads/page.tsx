import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { budgetText, initialsOf, leadStatusClass, leadStatusLabel, tabOf, type LeadTab } from "@/config/agent-leads";
import { getMyLeads } from "@/lib/agent-leads";

export default function Page(props: PageProps<"/agent/leads">) {
  return (
    <Suspense fallback={<Loading />}>
      <Leads searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Leads({ searchParams }: { searchParams: PageProps<"/agent/leads">["searchParams"] }) {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const sp = await searchParams;
  const tab: LeadTab = sp.tab === "new" || sp.tab === "nurture" ? sp.tab : "active";
  const all = await getMyLeads(user.id);
  const count = (t: LeadTab) => all.filter((l) => tabOf(l).includes(t)).length;
  const shown = all.filter((l) => tabOf(l).includes(tab));
  const tabs: { id: LeadTab; label: string }[] = [
    { id: "active", label: "Active" },
    { id: "new", label: "New" },
    { id: "nurture", label: "Nurture" },
  ];
  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <Link href="/agent" className="text-[13px] font-bold text-accent">‹ Home</Link>
          <h1 className="text-[28px] leading-tight font-extrabold">My Renter Leads</h1>
        </div>
        <Link href="/agent/leads/new" aria-label="Add a lead" className="glow grid size-12 place-items-center rounded-full border-2 border-accent text-accent">
          <Plus aria-hidden size={26} strokeWidth={2.5} />
        </Link>
      </div>
      <p className="text-xs text-text-3">
        Your own leads, only you can see them. Leads HBI pays for stay with HBI; HBI hands one to you when it assigns it.
      </p>
      <nav aria-label="Lead groups" className="grid grid-cols-3 gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/agent/leads?tab=${t.id}`}
            scroll={false}
            aria-current={t.id === tab ? "page" : undefined}
            className={`flex h-11 items-center justify-center rounded-full border text-[14px] font-extrabold ${t.id === tab ? "border-accent bg-accent text-bg" : "border-border bg-surface"}`}
          >
            {t.label} ({count(t.id)})
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <span className="pt-2 text-[13px] text-text-2">
          {all.length === 0 ? "No leads yet. Tap + to add your first one." : "Nothing here."}
        </span>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((l, i) => (
            <li key={l.id} className="rise" style={{ "--i": i } as React.CSSProperties}>
              <Link href={`/agent/leads/${l.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-gradient-to-br from-surface-2 to-surface p-3.5">
                <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-accent/80 bg-accent/10 text-lg font-extrabold text-accent">
                  {initialsOf(l.name)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-[17px] font-extrabold">
                    {l.name}
                    {l.is_test && <span className="ml-2 text-[11px] font-bold text-warn">TEST</span>}
                  </span>
                  <span className="truncate text-[13px] text-text-2">
                    {[l.bedrooms, budgetText(l.budget_min_cents, l.budget_max_cents)].filter(Boolean).join(" · ") || "No details yet"}
                  </span>
                  <span className={`w-fit rounded-md px-2 py-0.5 text-xs font-bold ${leadStatusClass[l.status]}`}>
                    {leadStatusLabel[l.status]}
                  </span>
                </span>
                <ChevronRight aria-hidden size={20} className="shrink-0 text-accent" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
