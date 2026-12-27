import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Loading, guardSide } from "@/components/SideGuard";
import { LeadControls } from "@/components/agent/LeadForms";
import { budgetText, initialsOf, leadStatusClass, leadStatusLabel } from "@/config/agent-leads";
import { getMyLead } from "@/lib/agent-leads";

export default function Page(props: PageProps<"/agent/leads/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={props.params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/agent/leads/[id]">["params"] }) {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const l = await getMyLead(user.id, id);
  if (!l) notFound();
  const rows = [
    ["Contact", l.contact],
    ["Bedrooms", l.bedrooms],
    ["Budget", budgetText(l.budget_min_cents, l.budget_max_cents)],
    ["Interested in", l.interested_in],
  ].filter(([, v]) => v);
  return (
    <div className="flex flex-col gap-4 pt-2">
      <Link href="/agent/leads" className="text-[13px] font-bold text-accent">‹ My leads</Link>
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full border-2 border-accent bg-accent/10 text-xl font-extrabold text-accent">
          {initialsOf(l.name)}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate text-[24px] leading-tight font-extrabold">
            {l.name}
            {l.is_test && <span className="ml-2 text-xs font-bold text-warn">TEST</span>}
          </h1>
          <span className={`w-fit rounded-md px-2 py-0.5 text-xs font-bold ${leadStatusClass[l.status]}`}>
            {l.nurture ? "Nurture" : leadStatusLabel[l.status]}
          </span>
        </div>
      </div>
      {rows.length > 0 && (
        <dl className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface px-4">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 py-3 text-[14px]">
              <dt className="text-text-2">{k}</dt>
              <dd className="text-right font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <LeadControls id={l.id} status={l.status} nurture={l.nurture} note={l.note} />
    </div>
  );
}
