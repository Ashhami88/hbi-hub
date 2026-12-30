import { Suspense } from "react";
import { Loading } from "@/components/SideGuard";
import { guardTeamTab } from "@/components/team/StaffOnly";
import { MarketingNav } from "@/components/team/MarketingNav";
import { RemoveButton, TaskCheck, TaskForm } from "@/components/team/MarketingForms";
import { loadMarketing } from "@/lib/marketing-data";
import { dueLabel } from "@/lib/marketing";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Tasks />
    </Suspense>
  );
}

async function Tasks() {
  const { user, blocked } = await guardTeamTab("marketing");
  if (!user) return blocked;
  const { tasks } = await loadMarketing();
  const now = new Date();
  return (
    <div className="flex flex-col gap-3.5 pt-2">
      <h1 className="text-[22px] font-extrabold">Marketing Tasks</h1>
      <MarketingNav current="/team/marketing/tasks" />
      <TaskForm />
      {tasks.length === 0 && <p className="text-[13px] text-text-2">No tasks yet.</p>}
      {tasks.map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <TaskCheck id={t.id} done={t.done} />
          <span className={`min-w-0 flex-1 text-[14px] ${t.done ? "text-text-2 line-through" : "font-bold"}`}>{t.title}</span>
          {t.due && <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-bold">{dueLabel(t.due, now)}</span>}
          <RemoveButton kind="task" id={t.id} />
        </div>
      ))}
    </div>
  );
}
