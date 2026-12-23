import { Suspense } from "react";
import { RefNo } from "@/components/RefNo";
import { blockNo } from "@/config/refs";
import { Loading } from "@/components/SideGuard";
import {
  CancelBlockButton,
  MakeBlockForm,
  type Place,
} from "@/components/team/ShowingForms";
import { RentedForm } from "@/components/team/RentedForm";
import { shortDate } from "@/config/tenant";
import { guardTeamTab } from "@/components/team/StaffOnly";
import {
  baltimoreDate,
  blockDay,
  blockHours,
  blockTime,
} from "@/config/showings";
import { formatCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Showings />
    </Suspense>
  );
}

type Block = {
  id: string;
  block_no: number;
  property_name: string;
  unit_label: string | null;
  starts_at: string;
  ends_at: string;
  spots: number;
  fee_cents: number;
  bonus_cents: number;
  note: string;
  cancelled_at: string | null;
  picked: number;
  agents: string[];
};
const TEST_PLACE = "Automated test property";
type Fee = {
  id: string;
  property_name: string;
  unit_label: string | null;
  agent_name: string;
  lease_signed_on: string;
  fee_cents: number;
};

/** Showings (Admin and Leasing): make blocks and see who picked them. */
async function Showings() {
  const { user, blocked } = await guardTeamTab("showings");
  if (!user) return blocked;
  const isAdmin = user.teamRole === "admin";
  const now = new Date();
  const db = await createClient();
  const [props, units, list, feeRows] = await Promise.all([
    db.from("properties").select("id, name").order("name"),
    db.from("units").select("id, label, property_id").order("label"),
    db.rpc("showing_blocks_for_team", { p_from: now.toISOString() }),
    isAdmin ? db.rpc("leasing_fees_list") : Promise.resolve({ data: [] }),
  ]);
  const places: Place[] = (props.data ?? [])
    .filter((p) => p.name !== TEST_PLACE)
    .map((p) => ({
      id: p.id as string,
      name: p.name as string,
      units: (units.data ?? [])
        .filter((u) => u.property_id === p.id)
        .map((u) => ({ id: u.id as string, label: u.label as string })),
    }));
  const blocks = ((list.data ?? []) as Block[]).filter(
    (b) => b.property_name !== TEST_PLACE,
  );
  const fees = ((feeRows.data ?? []) as Fee[]).filter(
    (f) => f.property_name !== TEST_PLACE,
  );
  const days = [
    ...new Set(blocks.map((b) => baltimoreDate(new Date(b.starts_at)))),
  ];

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-extrabold">Showings</h2>
        <span className="text-[13px] text-text-2">
          Make showing blocks for licensed agents to pick.
        </span>
      </div>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-3 lg:sticky lg:top-6">
          <MakeBlockForm places={places} today={baltimoreDate(now)} />
          {isAdmin && <RentedForm places={places} today={baltimoreDate(now)} />}
          {isAdmin && fees.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
              <span className="text-[13px] font-bold">
                Leasing fees recorded (SAMPLE)
              </span>
              {fees.slice(0, 5).map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-2 text-xs"
                >
                  <span>
                    {[f.property_name, f.unit_label]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    · {f.agent_name}
                    <span className="block text-text-3">
                      Lease signed {shortDate(f.lease_signed_on + "T12:00:00Z")}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold">
                    {formatCents(f.fee_cents)}
                  </span>
                </div>
              ))}
              <span className="text-xs text-text-3">
                All fees are on the Money tab.
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <span className="pt-2 text-[13px] font-bold lg:pt-0">
            Coming up · {blocks.filter((b) => !b.cancelled_at).length}
          </span>
          {blocks.length === 0 && (
            <span className="text-[13px] text-text-2">
              No blocks yet. Make one to get started.
            </span>
          )}
          {days.map((d) => {
            const today = blocks.filter(
              (b) => baltimoreDate(new Date(b.starts_at)) === d,
            );
            return (
              <div key={d} className="flex flex-col gap-2">
                <span className="text-xs font-bold tracking-[1px] text-text-2">
                  {blockDay(today[0].starts_at).toUpperCase()}
                </span>
                {today.map((b) => {
                  const full = b.picked >= b.spots;
                  return (
                    <div
                      key={b.id}
                      className={`flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4 ${b.cancelled_at ? "opacity-60" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                          {blockTime(b.starts_at, b.ends_at)}
                          <RefNo value={blockNo(b.block_no)} />
                        </span>
                        <span
                          className={`shrink-0 text-xs font-bold ${b.cancelled_at ? "text-warn" : full ? "text-good-text" : "text-accent"}`}
                        >
                          {b.cancelled_at
                            ? "Cancelled"
                            : `${b.picked} of ${b.spots} picked`}
                        </span>
                      </div>
                      <span className="text-xs text-text-2">
                        {[b.property_name, b.unit_label]
                          .filter(Boolean)
                          .join(" · ")}{" "}
                        · {blockHours(b.starts_at, b.ends_at)}
                      </span>
                      <span className="text-xs text-text-2">
                        Fee if it rents {formatCents(b.fee_cents)} (SAMPLE)
                        {b.bonus_cents > 0 && (
                          <span className="font-bold text-accent">
                            {" "}
                            · Hard to rent: +{formatCents(b.bonus_cents)} bonus
                          </span>
                        )}
                      </span>
                      {b.agents.length > 0 && (
                        <span className="text-xs">
                          Agents: {b.agents.join(", ")}
                        </span>
                      )}
                      {b.note && (
                        <span className="text-xs text-text-3">
                          Note: {b.note}
                        </span>
                      )}
                      {!b.cancelled_at && (
                        <CancelBlockButton id={b.id} picked={b.picked} />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
