import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { MarketingNav } from "@/components/team/MarketingNav";
import { CampaignEdit, CampaignForm, RemoveButton } from "@/components/team/MarketingForms";
import { loadMarketing } from "@/lib/marketing-data";
import { fmt, statusLabels } from "@/lib/marketing";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Campaigns />
    </Suspense>
  );
}

async function Campaigns() {
  const { user, blocked } = await guardTeamTab("marketing");
  if (!user) return blocked;
  const { campaigns } = await loadMarketing();
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <h1 className="text-[22px] font-extrabold">Campaigns</h1>
      <MarketingNav current="/team/marketing/campaigns" />
      <CampaignForm />
      {campaigns.length === 0 && <p className="text-[13px] text-text-2">No campaigns yet.</p>}
      {campaigns.map((c) => (
        <div key={c.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-[15px] font-extrabold">{c.name}</span>
              {c.goal && <span className="text-[12px] text-text-2">{c.goal}</span>}
            </div>
            <span className="shrink-0 text-[12px] font-bold text-text-2">
              {statusLabels[c.status]} · {fmt(c.reach)} reach · {fmt(c.leads)} leads
            </span>
          </div>
          <CampaignEdit id={c.id} status={c.status} reach={c.reach} leads={c.leads} />
          <div><RemoveButton kind="campaign" id={c.id} /></div>
        </div>
      ))}
      <span className="text-[11px] text-text-2">Reach and leads are entered by you.</span>
    </div>
  );
}
