import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { blockNo } from "@/config/refs";
import { MapPin } from "lucide-react";
import { Loading, guardSide } from "@/components/SideGuard";
import { DropButton, PickButton } from "@/components/agent/BlockButtons";
import { baltimoreDate, blockDay, blockHours, blockTime, isLateDrop, weekDays } from "@/config/showings";
import { formatCents } from "@/lib/money";
import { getAgentData, placeOf as place } from "@/lib/agent-data";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Blocks />
    </Suspense>
  );
}

const card = "flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4";

/** Showing blocks (spec 3.5): pick when you can show homes; drop free up to 24 hours ahead. */
async function Blocks() {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const now = new Date();
  const data = await getAgentData();
  if (!data) return <p className="pt-6 text-sm text-warn">Couldn&apos;t load your blocks. Please refresh.</p>;
  const { home } = data;
  const { blocks, picks } = home;
  const days = weekDays(now);
  // One scrolling list: today first, then each later day that has blocks.
  const groups = days
    .map((d, i) => ({
      date: d.date,
      title: `${i === 0 ? "TODAY" : d.dow.toUpperCase()} · ${d.label.toUpperCase()}`,
      today: i === 0,
      items: blocks.filter((b) => baltimoreDate(new Date(b.starts_at)) === d.date),
    }))
    .filter((g) => g.today || g.items.length > 0);

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="rise relative -mx-5 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-cover bg-[position:70%_55%]"
          style={{ backgroundImage: "url(/images/owner-skyline.jpg)" }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-bg/10" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex flex-col gap-1 px-5 py-6">
          <h1 className="text-[28px] leading-none font-extrabold">Blocks</h1>
          <span className="text-[13px] text-text-2">Pick when you can show homes. Drop free up to 24 hours ahead.</span>
        </div>
      </div>

      {!home.license_checked && (
        <div className="rounded-2xl border border-warn bg-surface p-4 text-[13px] font-semibold">
          HBI is still checking your license. You can look at blocks now and
          pick them once it&apos;s checked.
        </div>
      )}

      <h2 className="pt-1 text-lg font-extrabold">Available Showing Blocks</h2>
      {groups.length === 0 && (
        <span className="text-[13px] text-text-2">No open blocks right now. Check back soon.</span>
      )}
      {groups.map((g) => (
        <section key={g.date} className="flex flex-col gap-3">
          <h3 className="sticky top-0 z-10 -mx-5 bg-bg/95 px-5 py-2 text-[13px] font-extrabold tracking-[1px] text-accent backdrop-blur">
            {g.title}
          </h3>
          {g.items.length === 0 && (
            <span className="text-[13px] text-text-2">Nothing open today. Keep scrolling for the next days.</span>
          )}
          <div className="flex flex-col gap-3">
        {g.items.map((b, i) => {
            const left = b.spots - b.picked;
            return (
              <div
                key={b.id}
                className={`${card} rise ${i === 0 ? "border-accent/70 bg-gradient-to-br from-accent/15 to-surface shadow-[0_0_16px_color-mix(in_srgb,var(--accent)_25%,transparent)]" : "border-signal/40 bg-gradient-to-br from-signal/10 to-surface"}`}
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2 text-[20px] leading-tight font-extrabold">
                      {blockTime(b.starts_at, b.ends_at)}
                      <RefNo value={blockNo(b.block_no)} />
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-text-2">
                      <MapPin aria-hidden size={15} className="shrink-0 text-accent" />
                      {place(b)} · {blockHours(b.starts_at, b.ends_at)}
                    </span>
                    <span className="text-xs">
                      Fee if it rents {formatCents(b.fee_cents)} (SAMPLE)
                    </span>
                    {b.bonus_cents > 0 && (
                      <span className="text-xs font-bold text-accent">
                        Hard to rent: +{formatCents(b.bonus_cents)} bonus
                      </span>
                    )}
                    <span className="text-xs text-text-3">
                      {b.mine
                        ? "You picked this"
                        : `${left} ${left === 1 ? "spot" : "spots"} left`}
                    </span>
                  </div>
                  {b.mine ? (
                    <span className="shrink-0 text-xs font-bold text-good-text">
                      Picked ✓
                    </span>
                  ) : (
                    <PickButton
                      id={b.id}
                      full={left <= 0}
                      disabled={!home.license_checked}
                    />
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </section>
      ))}

      <span className="pt-2 text-xs font-bold tracking-[1px] text-text-2">
        MY BLOCKS
      </span>
      {picks.length === 0 && (
        <span className="text-[13px] text-text-2">
          Nothing picked yet. Tap Pick up on any block above.
        </span>
      )}
      <div className="flex flex-col gap-3">
        {picks.map((p) => (
          <div
            key={p.block_id}
            className={`${card} ${p.cancelled ? "opacity-70" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                {blockDay(p.starts_at)} · {blockTime(p.starts_at, p.ends_at)}
                <RefNo value={blockNo(p.block_no)} />
              </span>
              {p.cancelled && (
                <span className="shrink-0 text-xs font-bold text-warn">
                  Cancelled by HBI
                </span>
              )}
            </div>
            <span className="text-xs text-text-2">
              Showing · {place(p)} · {blockHours(p.starts_at, p.ends_at)}
            </span>
            <span className="text-xs">
              Fee if it rents {formatCents(p.fee_cents + p.bonus_cents)}{" "}
              (SAMPLE)
            </span>
            {p.note && (
              <span className="text-xs text-text-3">Note: {p.note}</span>
            )}
            {p.cancelled ? (
              <span className="text-xs text-text-2">
                HBI cancelled this block. It doesn&apos;t affect your standing.
              </span>
            ) : new Date(p.starts_at) > now ? null : (
              <span className="text-xs text-text-2">Happening now.</span>
            )}
            {new Date(p.starts_at) > now && (
              <DropButton
                id={p.block_id}
                late={!p.cancelled && isLateDrop(p.starts_at, now)}
                cancelled={p.cancelled}
              />
            )}
          </div>
        ))}
      </div>

    </div>
  );
}
