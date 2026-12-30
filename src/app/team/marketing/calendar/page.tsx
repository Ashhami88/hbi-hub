import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { MarketingNav } from "@/components/team/MarketingNav";
import { PostForm, RemoveButton } from "@/components/team/MarketingForms";
import { loadMarketing } from "@/lib/marketing-data";
import { channelBadge, channelLabels, shortDay } from "@/lib/marketing";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Calendar />
    </Suspense>
  );
}

async function Calendar() {
  const { user, blocked } = await guardTeamTab("marketing");
  if (!user) return blocked;
  const { posts } = await loadMarketing();
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <h1 className="text-[22px] font-extrabold">Content Calendar</h1>
      <MarketingNav current="/team/marketing/calendar" />
      <PostForm />
      {posts.length === 0 && <p className="text-[13px] text-text-2">No posts planned yet.</p>}
      {posts.map((p) => {
        const b = channelBadge[p.channel] ?? channelBadge.other;
        return (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-[12px] font-extrabold ${b.cls}`}>{b.text}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[14px] font-bold">{p.title}</span>
              <span className="text-[12px] text-text-2">{channelLabels[p.channel]} · {shortDay(p.post_date)}</span>
            </div>
            <RemoveButton kind="post" id={p.id} />
          </div>
        );
      })}
      <span className="text-[11px] text-text-2">A plan only. Nothing is posted anywhere from here.</span>
    </div>
  );
}
