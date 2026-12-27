import { createClient } from "@/lib/supabase/server";
import { baltimoreDate } from "@/config/showings";

export type OpenBlock = {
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
export type MyPick = {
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
export type AgentFee = {
  id: string;
  property_name: string;
  unit_label: string | null;
  lease_signed_on: string;
  fee_cents: number;
};
export type AgentHomeData = {
  license_checked: boolean;
  score: number;
  late_drops_90d: number;
  blocks: OpenBlock[];
  picks: MyPick[];
};

const TEST_PLACE = "Automated test property";

export const placeOf = (b: { property_name: string; unit_label: string | null }) =>
  [b.property_name, b.unit_label].filter(Boolean).join(" · ");
export const hoursOf = (b: { starts_at: string; ends_at: string }) =>
  (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 3_600_000;

/** The signed-in agent's blocks, picks and leasing fees (database rules limit it to their own). */
export async function getAgentData(): Promise<{ home: AgentHomeData; fees: AgentFee[] } | null> {
  const db = await createClient();
  const [{ data, error }, feeRows] = await Promise.all([db.rpc("agent_home"), db.rpc("leasing_fees_list")]);
  if (error || !data) return null;
  const raw = data as AgentHomeData;
  const home: AgentHomeData = {
    ...raw,
    blocks: raw.blocks.filter((b) => b.property_name !== TEST_PLACE),
    picks: raw.picks.filter((p) => p.property_name !== TEST_PLACE),
  };
  const fees = ((feeRows.data ?? []) as AgentFee[]).filter((f) => f.property_name !== TEST_PLACE);
  return { home, fees };
}

/** Today's date in Baltimore, as YYYY-MM-DD. */
export const todayBaltimore = (now = new Date()) => baltimoreDate(now);

/** "Good morning", "Good afternoon" or "Good evening" by the Baltimore clock. */
export function greeting(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/New_York" }).format(now)) % 24;
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
