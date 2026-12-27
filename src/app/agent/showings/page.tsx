import { Suspense } from "react";
import Link from "next/link";
import { RefNo } from "@/components/RefNo";
import { Loading, guardSide } from "@/components/SideGuard";
import { DropButton } from "@/components/agent/BlockButtons";
import { blockNo } from "@/config/refs";
import { blockDay, blockHours, blockTime, isLateDrop } from "@/config/showings";
import { getAgentData, placeOf } from "@/lib/agent-data";
import { formatCents } from "@/lib/money";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Showings />
    </Suspense>
  );
}

const card = "flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4";

/** My showings: the blocks you picked, coming up first, then past ones. */
async function Showings() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const data = await getAgentData();
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your showings. Please refresh.</p>;
  const now = new Date();
  const picks = [...data.home.picks].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const upcoming = picks.filter((p) => new Date(p.ends_at) > now);
  const past = picks.filter((p) => new Date(p.ends_at) <= now).reverse();

  const row = (p: (typeof picks)[number]) => (
    <div key={p.block_id} className={`${card} ${p.cancelled ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
          {blockDay(p.starts_at)} · {blockTime(p.starts_at, p.ends_at)}
          <RefNo value={blockNo(p.block_no)} />
        </span>
        {p.cancelled && <span className="shrink-0 text-xs font-bold text-warn">Cancelled by HBI</span>}
      </div>
      <span className="text-xs text-text-2">
        Showing · {placeOf(p)} · {blockHours(p.starts_at, p.ends_at)}
      </span>
      <span className="text-xs">Fee if it rents {formatCents(p.fee_cents + p.bonus_cents)} (SAMPLE)</span>
      {p.note && <span className="text-xs text-text-3">Note: {p.note}</span>}
      {p.cancelled ? (
        <span className="text-xs text-text-2">HBI cancelled this block. It doesn&apos;t affect your standing.</span>
      ) : new Date(p.starts_at) <= now && new Date(p.ends_at) > now ? (
        <span className="text-xs font-bold text-good-text">Happening now.</span>
      ) : null}
      {new Date(p.starts_at) > now && (
        <DropButton id={p.block_id} late={!p.cancelled && isLateDrop(p.starts_at, now)} cancelled={p.cancelled} />
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold">My showings</h1>
        <span className="text-[13px] text-text-2">
          The blocks you picked. A drop more than 24 hours ahead is free.
        </span>
      </div>
      {upcoming.length === 0 ? (
        <div className={card}>
          <span className="text-[13px] text-text-2">Nothing coming up.</span>
          <Link href="/agent/blocks" className="self-start text-[13px] font-bold text-accent">
            Pick showing blocks ›
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">{upcoming.map(row)}</div>
      )}
      {past.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-xs font-bold tracking-[1px] text-text-2 [&::-webkit-details-marker]:hidden">
            PAST SHOWINGS · {past.length}
            <span aria-hidden className="transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="flex flex-col gap-3 pt-1">{past.map(row)}</div>
        </details>
      )}
    </div>
  );
}
