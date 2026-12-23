import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Star } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { cardClass } from "@/components/owner/styles";
import {
  checksLine,
  hiredByLine,
  isNewToHbi,
  tradesOf,
  type NetworkPro,
} from "@/config/network";
import { createClient } from "@/lib/supabase/server";

export default function Page(props: PageProps<"/owner/network">) {
  return (
    <Suspense fallback={<Loading />}>
      <Network searchParams={props.searchParams} />
    </Suspense>
  );
}

/** HBI Network (spec 3.7): pros rated by owners who actually hired them through HBI. */
async function Network({
  searchParams,
}: {
  searchParams: PageProps<"/owner/network">["searchParams"];
}) {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const db = await createClient();
  const { data } = await db.rpc("network_pros");
  const pros = (data ?? []) as NetworkPro[];
  const trades = tradesOf(pros);
  const sp = await searchParams;
  const trade = trades.includes(String(sp.trade)) ? String(sp.trade) : "";
  const shown = trade ? pros.filter((p) => p.trades.includes(trade)) : pros;
  const chip = (on: boolean) =>
    `flex h-10 shrink-0 items-center rounded-full border px-4 text-xs font-bold ${on ? "border-accent bg-text text-bg" : "border-border bg-surface"}`;

  return (
    <div className="flex flex-col gap-3 pt-2">
      <Link
        href="/owner/request"
        className="text-[13px] font-semibold text-text-2"
      >
        ← Back to Request
      </Link>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">HBI Network</h2>
        <span className="text-[13px] text-text-2">
          Pros rated by landlords and property managers who actually hired them
          through HBI.
        </span>
      </div>
      <nav
        aria-label="Trade"
        className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
      >
        <Link
          href="/owner/network"
          scroll={false}
          aria-current={!trade ? "page" : undefined}
          className={chip(!trade)}
        >
          All
        </Link>
        {trades.map((t) => (
          <Link
            key={t}
            href={`/owner/network?trade=${encodeURIComponent(t)}`}
            scroll={false}
            aria-current={t === trade ? "page" : undefined}
            className={chip(t === trade)}
          >
            {t}
          </Link>
        ))}
      </nav>
      {shown.length === 0 && (
        <span className="text-[13px] text-text-2">
          No pros for this trade yet.
        </span>
      )}
      {shown.map((p) => {
        const fresh = isNewToHbi(p);
        const checks = checksLine(p);
        return (
          <Link
            key={p.user_id}
            href={`/owner/network/${p.user_id}`}
            className={`${cardClass} gap-1.5`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <span className="text-[15px] font-bold">{p.full_name}</span>
              {fresh ? (
                <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] font-bold text-text-2">
                  New to HBI
                </span>
              ) : p.avg_stars !== null ? (
                <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold">
                  <Star
                    aria-hidden
                    className="size-4 fill-accent text-accent"
                  />
                  {Number(p.avg_stars).toFixed(1)}
                </span>
              ) : null}
            </div>
            <span className="text-xs text-text-2">
              {p.trades.join(", ") || "General"}
              {p.area ? ` · ${p.area}` : ""}
            </span>
            <span className="text-xs">
              {fresh
                ? `${p.jobs_done} HBI ${p.jobs_done === 1 ? "job" : "jobs"} so far`
                : hiredByLine(p.hired_by)}
            </span>
            <span className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-bold ${checks ? "text-good-text" : "text-text-3"}`}
              >
                {checks ? `✓ ${checks}` : "Checks not done yet"}
              </span>
              <ChevronRight
                aria-hidden
                size={16}
                className="shrink-0 text-text-2"
              />
            </span>
          </Link>
        );
      })}
      <span className="pt-1 text-xs text-text-3">
        Sample pros and reviews. Reviews come only from approved HBI jobs.
      </span>
    </div>
  );
}
