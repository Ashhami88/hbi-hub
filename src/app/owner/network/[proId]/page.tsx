import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { cardClass } from "@/components/owner/styles";
import {
  checksLine,
  isNewToHbi,
  newToHbiUnder,
  type NetworkPro,
} from "@/config/network";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page(props: PageProps<"/owner/network/[proId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <ProPage params={props.params} />
    </Suspense>
  );
}

type Review = {
  id: string;
  who: string;
  stars: number;
  would_hire_again: boolean;
  note: string;
  created_at: string;
};

/** One pro on the HBI Network: checks, stats, verified reviews, Request this pro. */
async function ProPage({
  params,
}: {
  params: PageProps<"/owner/network/[proId]">["params"];
}) {
  const { user, blocked } = await guardSide("owner");
  if (!user) return blocked;
  const { proId } = await params;
  const db = await createClient();
  const [{ data: rows }, { data: revs }, { data: profileRows }] = await Promise.all([
    db.rpc("network_pros"),
    db.rpc("network_reviews", { p_pro: proId }),
    db.rpc("network_pro_bio", { p_pro: proId }),
  ]);
  const p = ((rows ?? []) as NetworkPro[]).find((x) => x.user_id === proId);
  if (!p) notFound();
  const reviews = (revs ?? []) as Review[];
  const publicProfile = (profileRows?.[0] ?? { business_name: "", bio: "" }) as {
    business_name: string;
    bio: string;
  };
  const fresh = isNewToHbi(p);
  const checks = checksLine(p);
  const stats = [
    {
      value: p.hire_again_pct === null ? "–" : `${p.hire_again_pct}%`,
      label: "Would hire again",
    },
    {
      value: p.on_time_pct === null ? "–" : `${p.on_time_pct}%`,
      label: "On time",
    },
    { value: String(p.jobs_done), label: "HBI jobs" },
  ];

  return (
    <div className="flex flex-col gap-3 pt-2">
      <Link
        href="/owner/network"
        className="text-[13px] font-semibold text-text-2"
      >
        ← Back to the list
      </Link>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2.5">
          <h2 className="text-xl font-extrabold">{p.full_name}</h2>
          {!fresh && p.avg_stars !== null && (
            <span className="flex shrink-0 items-center gap-1 text-lg font-extrabold">
              <Star aria-hidden className="size-5 fill-accent text-accent" />
              {Number(p.avg_stars).toFixed(1)}
            </span>
          )}
        </div>
        <span className="text-[13px] text-text-2">
          {p.trades.join(", ") || "General"}
          {p.area ? ` · ${p.area}` : ""}
        </span>
        {publicProfile.business_name && (
          <span className="text-sm font-bold">{publicProfile.business_name}</span>
        )}
        {publicProfile.bio && (
          <p className="max-w-prose whitespace-pre-wrap text-[13px] leading-relaxed text-text-2">
            {publicProfile.bio}
          </p>
        )}
        <span
          className={`text-xs font-bold ${checks ? "text-good-text" : "text-text-3"}`}
        >
          {checks ? `✓ ${checks}` : "Checks not done yet"}
        </span>
      </div>

      {fresh ? (
        <div className={`${cardClass} text-[13px]`}>
          <span className="font-bold">New to HBI.</span>
          <span className="text-text-2">
            Scores show after {newToHbiUnder} completed jobs. {p.jobs_done} so
            far.
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-0.5 rounded-2xl border border-border bg-surface px-2 py-3 text-center"
            >
              <span className="text-lg font-extrabold">{s.value}</span>
              <span className="text-[11px] font-bold text-text-2">
                {s.label}
              </span>
            </div>
          ))}
        </div>
      )}

      <span className="pt-1 text-xs font-bold tracking-[1px] text-text-2">
        REVIEWS
      </span>
      {reviews.length === 0 && (
        <span className="text-[13px] text-text-2">No reviews yet.</span>
      )}
      {reviews.map((r) => (
        <div key={r.id} className={`${cardClass} gap-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold">{r.who}</span>
            {!fresh && (
              <span
                className="flex items-center gap-0.5"
                aria-label={`${r.stars} stars`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    aria-hidden
                    className={`size-3.5 ${n <= r.stars ? "fill-accent text-accent" : "text-text-3"}`}
                  />
                ))}
              </span>
            )}
          </div>
          {r.note && <span className="text-[13px]">{r.note}</span>}
          <span className="text-xs text-text-2">
            {r.would_hire_again ? "Would hire again" : "Would not hire again"} ·{" "}
            {shortDate(r.created_at)}
          </span>
          <span className="self-start rounded-full border border-good px-2 py-0.5 text-[11px] font-bold text-good-text">
            Verified HBI job
          </span>
        </div>
      ))}

      <Link
        href={`/owner/request?pro=${p.user_id}`}
        className="glow mt-1 flex h-[50px] items-center justify-center rounded-[14px] bg-accent text-[15px] font-extrabold text-bg"
      >
        Request this pro
      </Link>
      <span className="text-center text-xs text-text-2">
        It goes to them first. If they can&apos;t take it in time, it goes to
        all fitting pros, and you&apos;ll see that in the tracker.
      </span>
      <span className="text-xs text-text-3">Sample pros and reviews.</span>
    </div>
  );
}
