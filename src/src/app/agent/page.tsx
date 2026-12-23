import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { blockNo } from "@/config/refs";
import Link from "next/link";
import { Loading, SignOutButton, guardSide } from "@/components/SideGuard";
import { DropButton, PickButton } from "@/components/agent/BlockButtons";
import {
  baltimoreDate,
  blockDay,
  blockHours,
  blockTime,
  isLateDrop,
  standingLevel,
  standingRule,
  weekDays,
} from "@/config/showings";
import { formatCents } from "@/lib/money";
import { shortDate } from "@/config/tenant";
import { createClient } from "@/lib/supabase/server";

export default function Page(props: PageProps<"/agent">) {
  return (
    <Suspense fallback={<Loading />}>
      <AgentHome searchParams={props.searchParams} />
    </Suspense>
  );
}

type OpenBlock = {
  id: string;
  block_no: number;
  property_name: string;
  unit_label: string | null;
  starts_at: string;
  ends_at: string;
  fee_cents: number;
  bonus_cents: number;
  note: string;
  spots: number;
  picked: number;
  mine: boolean;
};
type MyPick = {
  block_id: string;
  block_no: number;
  property_name: string;
  unit_label: string | null;
  starts_at: string;
  ends_at: string;
  fee_cents: number;
  bonus_cents: number;
  note: string;
  cancelled: boolean;
};
type Home = {
  license_checked: boolean;
  score: number;
  late_drops_90d: number;
  blocks: OpenBlock[];
  picks: MyPick[];
};
const TEST_PLACE = "Automated test property";
const card =
  "flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4";
const place = (b: { property_name: string; unit_label: string | null }) =>
  [b.property_name, b.unit_label].filter(Boolean).join(" · ");
const hoursOf = (b: { starts_at: string; ends_at: string }) =>
  (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3_600_000;

/** Showing blocks (spec 3.5): pick when you can show homes; drop free up to 24 hours ahead. */
async function AgentHome({
  searchParams,
}: {
  searchParams: PageProps<"/agent">["searchParams"];
}) {
  const { user, blocked } = await guardSide("agent");
  if (!user) return blocked;
  const now = new Date();
  const db = await createClient();
  const [{ data, error }, feeRows] = await Promise.all([
    db.rpc("agent_home"),
    db.rpc("leasing_fees_list"),
  ]);
  const fees = (
    (feeRows.data ?? []) as {
      id: string;
      property_name: string;
      unit_label: string | null;
      lease_signed_on: string;
      fee_cents: number;
    }[]
  ).filter((f) => f.property_name !== TEST_PLACE);
  if (error || !data)
    return (
      <p className="pt-6 text-sm text-warn">
        Couldn&apos;t load your blocks. Please refresh.
      </p>
    );
  const home = data as Home;
  const blocks = home.blocks.filter((b) => b.property_name !== TEST_PLACE);
  const picks = home.picks.filter((p) => p.property_name !== TEST_PLACE);
  const days = weekDays(now);
  const sp = await searchParams;
  const day = days.some((d) => d.date === sp.day)
    ? String(sp.day)
    : days[0].date;
  const level = standingLevel(home.score);
  const weekHours = picks
    .filter((p) => !p.cancelled)
    .reduce((h, p) => h + hoursOf(p), 0);
  const dayBlocks = blocks.filter(
    (b) => baltimoreDate(new Date(b.starts_at)) === day,
  );

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Pick your blocks</h2>
        <span className="text-[13px] text-text-2">
          Pick when you can show homes. Drop a block free up to 24 hours ahead.
        </span>
      </div>

      {!home.license_checked && (
        <div className="rounded-2xl border border-warn bg-surface p-4 text-[13px] font-semibold">
          HBI is still checking your license. You can look at blocks now and
          pick them once it&apos;s checked.
        </div>
      )}

      <div className={card}>
        <span className="text-xs font-bold tracking-[1px] text-text-2">
          THIS WEEK
        </span>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-extrabold">
            {picks.filter((p) => !p.cancelled).length}{" "}
            {picks.filter((p) => !p.cancelled).length === 1
              ? "block"
              : "blocks"}
          </span>
          <span className="text-[13px] font-bold text-text-2">
            {Number.isInteger(weekHours) ? weekHours : weekHours.toFixed(1)} hr
          </span>
        </div>
        <span className="text-xs text-text-2">
          You are paid when a unit rents or a sale closes, not for showing time.
        </span>
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-bold">Standing</span>
            <span
              className={`font-extrabold ${level === "Great" ? "text-good-text" : level === "Good" ? "text-accent" : "text-warn"}`}
            >
              {level}
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-surface-2"
            role="meter"
            aria-label="Standing"
            aria-valuenow={home.score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-full ${level === "Great" ? "bg-good" : level === "Good" ? "bg-accent" : "bg-warn"}`}
              style={{ width: `${home.score}%` }}
            />
          </div>
          <span className="text-xs text-text-3">
            {home.late_drops_90d === 0
              ? `No late drops in the last ${standingRule.days} days.`
              : `${home.late_drops_90d} late ${home.late_drops_90d === 1 ? "drop" : "drops"} in the last ${standingRule.days} days.`}
          </span>
        </div>
        <span className="text-xs text-text-3">
          Showings only. Licensed agents, working under HBI&apos;s broker.
        </span>
      </div>

      <nav aria-label="Pick a day" className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const set = picks.filter(
            (p) =>
              !p.cancelled && baltimoreDate(new Date(p.starts_at)) === d.date,
          ).length;
          const on = d.date === day;
          return (
            <Link
              key={d.date}
              href={`/agent?day=${d.date}`}
              scroll={false}
              aria-current={on ? "date" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center rounded-xl border text-center ${on ? "border-text bg-text text-bg" : "border-border bg-surface"}`}
            >
              <span className="text-[11px] font-bold">{d.dow}</span>
              <span className="text-[15px] font-extrabold">{d.num}</span>
              <span
                className={`text-[10px] font-bold ${on ? "" : "text-accent"}`}
              >
                {set > 0 ? `${set} set` : " "}
              </span>
            </Link>
          );
        })}
      </nav>

      <span className="pt-1 text-xs font-bold tracking-[1px] text-text-2">
        OPEN SHOWING BLOCKS ·{" "}
        {days.find((d) => d.date === day)!.dow === "Today"
          ? "TODAY"
          : blockDay(
              dayBlocks[0]?.starts_at ?? `${day}T17:00:00Z`,
            ).toUpperCase()}
      </span>
      {dayBlocks.length === 0 && (
        <span className="text-[13px] text-text-2">
          No open blocks this day. Try another day.
        </span>
      )}
      <div className="flex flex-col gap-3">
        {dayBlocks.map((b) => {
          const left = b.spots - b.picked;
          return (
            <div key={b.id} className={card}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                    {blockTime(b.starts_at, b.ends_at)}
                    <RefNo value={blockNo(b.block_no)} />
                  </span>
                  <span className="text-xs text-text-2">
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

      <span className="pt-2 text-xs font-bold tracking-[1px] text-text-2">
        MY LEASING FEES
      </span>
      {fees.length === 0 ? (
        <span className="text-[13px] text-text-2">
          No fees yet. When a unit you showed rents, HBI records your fee here.
        </span>
      ) : (
        <div className={card}>
          {fees.map((f) => (
            <div
              key={f.id}
              className="flex items-baseline justify-between gap-3 text-[13px]"
            >
              <span>
                {place(f)}
                <span className="block text-xs text-text-2">
                  Lease signed {shortDate(f.lease_signed_on + "T12:00:00Z")} ·
                  paid through HBI&apos;s broker
                </span>
              </span>
              <span className="shrink-0 font-bold">
                {formatCents(f.fee_cents)}
              </span>
            </div>
          ))}
          <span className="text-xs text-text-3">
            SAMPLE amounts. This app records fees; it doesn&apos;t pay them.
          </span>
        </div>
      )}

      <p className="pt-2 text-xs text-text-3">
        Fees are paid after the lease is signed and first month&apos;s rent
        clears (sample). Licensed agents are paid through HBI&apos;s broker. You
        work as an independent contractor, so HBI does not withhold taxes and
        sends a 1099 at $2,000 or more. Fees shown are samples.
      </p>

      <div className="mt-4">
        <SignOutButton />
      </div>
    </div>
  );
}
