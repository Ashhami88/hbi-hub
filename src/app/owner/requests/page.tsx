import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { AutoRefresh } from "@/components/pro/AutoRefresh";
import { ActivityFeed, LiveDot, RequestCard, laneStyle } from "@/components/owner/RequestParts";
import { markOwnerNoticesRead } from "@/app/owner/actions";
import { getOwnerJobs, getOwnerNotifications, getProName, type OwnerJob } from "@/lib/owner-data";
import { attention, type Lane } from "@/lib/requests";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Requests />
    </Suspense>
  );
}

const order: Lane[] = ["you", "live", "wait", "done"];
const heading: Record<Lane, string> = {
  you: "NEEDS YOU",
  live: "HAPPENING NOW",
  wait: "WAITING",
  done: "RECENTLY FINISHED",
};

/** Requests overview: a live command center. Counts, what needs the owner, what is moving, and recent activity. */
async function Requests() {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const [jobs, notices] = await Promise.all([getOwnerJobs(), getOwnerNotifications(8)]);
  const now = new Date();

  const names = Object.fromEntries(
    await Promise.all(
      jobs.filter((j) => j.pro_id && !["approved", "refunded", "cancelled"].includes(j.status)).map(async (j) => [j.id, await getProName(j.pro_id)] as const),
    ),
  ) as Record<string, string | null>;

  const lanes: Record<Lane, OwnerJob[]> = { you: [], live: [], wait: [], done: [] };
  for (const j of jobs) lanes[attention({ ...j, proName: names[j.id] }).lane].push(j);
  const unread = notices.filter((n) => !n.read_at).length;

  return (
    <div className="flex flex-col gap-5 pt-2">
      <AutoRefresh seconds={30} />
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-extrabold tracking-[0.2em] text-accent">REQUESTS</span>
          <h1 className="text-[28px] leading-tight font-extrabold">
            Command <em className="text-accent">center</em>
          </h1>
          <span className="flex items-center gap-2 text-[12px] text-text-2">
            <LiveDot /> Live · refreshes every 30 seconds
          </span>
        </div>
        <Link href="/owner/request" className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[14px] font-extrabold text-bg">
          <Plus aria-hidden size={16} strokeWidth={3} /> New
        </Link>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {order.map((l) => (
          <div key={l} className={`flex flex-col items-center gap-1 rounded-2xl border bg-surface px-1 py-3 text-center ${lanes[l].length && l === "you" ? "border-accent/70" : "border-border"}`}>
            <span className={`text-[22px] leading-none font-extrabold ${l === "you" && lanes.you.length ? "text-accent" : ""}`}>{lanes[l].length}</span>
            <span className="text-[11px] leading-tight text-text-2">{laneStyle[l].label}</span>
          </div>
        ))}
      </div>

      {jobs.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-6 text-center">
          <span className="text-[15px] font-extrabold">No requests yet</span>
          <span className="text-[13px] text-text-2">Send your first repair request and follow it here, step by step.</span>
        </div>
      )}

      {order.map((l) => {
        const list = l === "done" ? lanes[l].slice(0, 5) : lanes[l];
        if (list.length === 0) return null;
        return (
          <section key={l} className="flex flex-col gap-2.5">
            <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">
              {heading[l]} · {lanes[l].length}
            </h2>
            {list.map((j) => (
              <RequestCard key={j.id} job={j} proName={names[j.id] ?? null} />
            ))}
          </section>
        );
      })}

      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-extrabold tracking-[1.4px] text-text-2">
            ACTIVITY{unread > 0 ? ` · ${unread} NEW` : ""}
          </h2>
          {unread > 0 && (
            <form action={markOwnerNoticesRead}>
              <button className="rounded-lg border border-border px-2.5 py-1.5 text-[12px] font-bold text-text-2">Mark all read</button>
            </form>
          )}
        </div>
        <ActivityFeed items={notices} now={now} />
      </section>
    </div>
  );
}
