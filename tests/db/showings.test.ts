/**
 * Phase 7, Step A: showing blocks. Test blocks go to "Automated test property"
 * only, and each test cancels what it made.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const password = process.env.TEST_USER_PASSWORD!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const secret = createClient(url, process.env.SUPABASE_SECRET_KEY!, noSession);

type Person = { db: SupabaseClient; id: string };
async function signedInAs(email: string): Promise<Person> {
  const db = createClient(url, publishableKey, noSession);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error)
    throw new Error(
      `Could not sign in as ${email}: ${error.message}. Run npm run seed.`,
    );
  return { db, id: data.user.id };
}

let admin: Person,
  ops: Person,
  leasing: Person,
  books: Person,
  agent: Person,
  owner: Person,
  tenant: Person;
let testProperty: string;

// A date a few days ahead, as Baltimore sees it.
const ahead = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA", {
    timeZone: "America/New_York",
  });
const block = (over: Record<string, unknown> = {}) => ({
  p_property: testProperty,
  p_unit: null,
  p_date: ahead(3),
  p_start: "10:00",
  p_end: "12:00",
  p_spots: 2,
  p_fee_cents: 45000,
  p_bonus_cents: 0,
  p_note: "Automated test block",
  ...over,
});

beforeAll(async () => {
  [admin, ops, leasing, books, agent, owner, tenant] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
    signedInAs("test.books@example.com"),
    signedInAs("test.agent@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.tenant@example.com"),
  ]);
  testProperty = (
    await admin.db
      .from("properties")
      .select("id")
      .eq("name", "Automated test property")
      .single()
  ).data!.id;
}, 30_000);

describe("making showing blocks", () => {
  test("only Admin and Leasing can make, cancel or list them", async () => {
    for (const p of [ops, books, agent, owner, tenant]) {
      expect(
        (await p.db.rpc("create_showing_block", block())).error?.message,
      ).toMatch(/only hbi admin or leasing/i);
      expect(
        (await p.db.rpc("showing_blocks_for_team")).error?.message,
      ).toMatch(/only hbi admin or leasing/i);
    }
  });

  test("bad times and amounts are refused", async () => {
    const bad = async (over: Record<string, unknown>) =>
      (await leasing.db.rpc("create_showing_block", block(over))).error
        ?.message;
    expect(await bad({ p_end: "09:00" })).toMatch(/end time must be after/i);
    expect(await bad({ p_end: "10:15" })).toMatch(/at least 30 minutes/i);
    expect(await bad({ p_end: "19:00" })).toMatch(/8 hours or less/i);
    expect(await bad({ p_date: ahead(-2) })).toMatch(/in the future/i);
    expect(await bad({ p_date: ahead(90) })).toMatch(/60 days ahead/i);
    expect(await bad({ p_spots: 0 })).toMatch(/spots must be 1 to 10/i);
    expect(await bad({ p_fee_cents: -1 })).toMatch(/fee must be/i);
  });

  test("a block is made in Baltimore time, listed, and can be cancelled once", async () => {
    const { data, error } = await leasing.db.rpc(
      "create_showing_block",
      block({ p_bonus_cents: 10000 }),
    );
    expect(error).toBeNull();
    const b = data as { id: string; starts_at: string; ends_at: string };
    // 10 AM in Baltimore.
    expect(
      new Date(b.starts_at).toLocaleTimeString("en-US", {
        timeZone: "America/New_York",
        hour: "numeric",
      }),
    ).toBe("10 AM");

    const list = (await admin.db.rpc("showing_blocks_for_team")).data as {
      id: string;
      picked: number;
      bonus_cents: number;
    }[];
    const row = list.find((x) => x.id === b.id)!;
    expect([row.picked, row.bonus_cents]).toEqual([0, 10000]);

    // The agent sees the live block; others see nothing.
    expect(
      (await agent.db.from("showing_blocks").select("id").eq("id", b.id)).data,
    ).toHaveLength(1);
    for (const p of [ops, books, owner, tenant])
      expect(
        (await p.db.from("showing_blocks").select("id").eq("id", b.id)).data,
      ).toEqual([]);

    // Nobody can change a block directly.
    expect(
      (
        await admin.db
          .from("showing_blocks")
          .update({ spots: 9 })
          .eq("id", b.id)
          .select()
      ).data ?? [],
    ).toEqual([]);

    expect(
      (await admin.db.rpc("cancel_showing_block", { p_block: b.id })).error,
    ).toBeNull();
    expect(
      (await admin.db.rpc("cancel_showing_block", { p_block: b.id })).error
        ?.message,
    ).toMatch(/already cancelled/i);
    // A cancelled block the agent never picked is hidden from them.
    expect(
      (await agent.db.from("showing_blocks").select("id").eq("id", b.id)).data,
    ).toEqual([]);

    const log = await admin.db
      .from("audit_log")
      .select("action")
      .contains("details", { block_id: b.id });
    expect((log.data ?? []).map((l) => l.action).sort()).toEqual([
      "block.cancelled",
      "block.created",
    ]);
  });
});

describe("agents pick and drop blocks", () => {
  const made: string[] = [];
  let agentId: string;
  const make = async (over: Record<string, unknown> = {}) => {
    const { data, error } = await leasing.db.rpc(
      "create_showing_block",
      block(over),
    );
    if (error) throw error;
    made.push((data as { id: string }).id);
    return (data as { id: string }).id;
  };
  // Clear this test's late drops so standing returns to normal afterwards.
  const clearPicks = async () => {
    for (const id of made)
      await secret.from("block_picks").delete().eq("block_id", id);
  };
  beforeAll(async () => {
    agentId = agent.id;
  });
  afterAll(async () => {
    await clearPicks();
    for (const id of made)
      await admin.db.rpc("cancel_showing_block", { p_block: id }).then(
        () => null,
        () => null,
      );
  });

  test("only agents can pick, drop or open the agent screen", async () => {
    const id = await make();
    for (const p of [admin, leasing, owner, tenant]) {
      expect(
        (await p.db.rpc("pick_block", { p_block: id })).error?.message,
      ).toMatch(/only licensed showing agents/i);
      expect((await p.db.rpc("agent_home")).error?.message).toMatch(
        /only licensed showing agents/i,
      );
    }
  });

  test("an agent can't hold overlapping blocks or ones less than the gap apart", async () => {
    const day = ahead(5);
    const a = await make({ p_date: day, p_start: "10:00", p_end: "12:00" });
    const overlap = await make({ p_date: day, p_start: "11:00", p_end: "13:00" });
    const tooClose = await make({ p_date: day, p_start: "12:30", p_end: "14:00" });
    const farEnough = await make({ p_date: day, p_start: "13:00", p_end: "15:00" });
    expect((await agent.db.rpc("pick_block", { p_block: a })).error).toBeNull();
    for (const id of [overlap, tooClose])
      expect(
        (await agent.db.rpc("pick_block", { p_block: id })).error?.message,
      ).toMatch(/already have a block at this time/i);
    expect(
      (await agent.db.rpc("pick_block", { p_block: farEnough })).error,
    ).toBeNull();
    // Dropping the first block frees its time again.
    await agent.db.rpc("drop_block", { p_block: a });
    expect(
      (await agent.db.rpc("pick_block", { p_block: overlap })).error,
    ).not.toBeNull(); // still too close to the 13:00 block
  });

  test("an unchecked license can't pick", async () => {
    const id = await make();
    await secret
      .from("agent_profiles")
      .update({ license_checked_at: null })
      .eq("user_id", agentId);
    try {
      expect(
        (await agent.db.rpc("pick_block", { p_block: id })).error?.message,
      ).toMatch(/still checking your license/i);
      expect(
        (
          (await agent.db.rpc("agent_home")).data as {
            license_checked: boolean;
          }
        ).license_checked,
      ).toBe(false);
    } finally {
      await secret
        .from("agent_profiles")
        .update({ license_checked_at: new Date().toISOString() })
        .eq("user_id", agentId);
    }
  });

  test("pick once, spots fill, early drop is free, late drop lowers standing", async () => {
    const before = (
      (await agent.db.rpc("agent_home")).data as { score: number }
    ).score;
    const id = await make({ p_spots: 1 });
    expect(
      (await agent.db.rpc("pick_block", { p_block: id })).error,
    ).toBeNull();
    expect(
      (await agent.db.rpc("pick_block", { p_block: id })).error?.message,
    ).toMatch(/already picked/i);
    const home = (await agent.db.rpc("agent_home")).data as {
      blocks: { id: string; mine: boolean; picked: number }[];
      picks: { block_id: string }[];
    };
    expect(home.blocks.find((b) => b.id === id)).toMatchObject({
      mine: true,
      picked: 1,
    });
    expect(home.picks.some((p) => p.block_id === id)).toBe(true);
    // Staff see who picked it; the block is full.
    const row = (
      (await leasing.db.rpc("showing_blocks_for_team")).data as {
        id: string;
        picked: number;
        agents: string[];
      }[]
    ).find((b) => b.id === id)!;
    expect(row.picked).toBe(1);
    expect(row.agents).toEqual(["Avery Agent (test)"]);

    // 3 days ahead: a free drop.
    const d1 = (await agent.db.rpc("drop_block", { p_block: id })).data as {
      late_drop: boolean;
    };
    expect(d1.late_drop).toBe(false);
    expect(
      (await agent.db.rpc("drop_block", { p_block: id })).error?.message,
    ).toMatch(/haven't picked/i);

    // Starting in about 12 hours: a late drop, which lowers standing by 10.
    const soon = new Date(Date.now() + 12 * 3_600_000);
    const hhmm = (d: Date) =>
      d.toLocaleTimeString("en-GB", {
        timeZone: "America/New_York",
        hour: "2-digit",
        minute: "2-digit",
      });
    const end = new Date(soon.getTime() + 60 * 60_000);
    const lateId = await make({
      p_date: soon.toLocaleDateString("en-CA", {
        timeZone: "America/New_York",
      }),
      p_start: hhmm(soon),
      p_end: baltimoreSameDay(soon, end) ? hhmm(end) : "23:59",
    });
    expect(
      (await agent.db.rpc("pick_block", { p_block: lateId })).error,
    ).toBeNull();
    const d2 = (await agent.db.rpc("drop_block", { p_block: lateId })).data as {
      late_drop: boolean;
    };
    expect(d2.late_drop).toBe(true);
    const after = (await agent.db.rpc("agent_home")).data as {
      score: number;
      late_drops_90d: number;
    };
    expect(after.score).toBe(Math.max(0, before - 10));

    const log = await admin.db
      .from("audit_log")
      .select("action")
      .in("details->>block_id", [id, lateId]);
    expect((log.data ?? []).map((l) => l.action)).toEqual(
      expect.arrayContaining([
        "block.picked",
        "block.dropped",
        "block.dropped_late",
      ]),
    );

    // Agents can't write picks directly.
    expect(
      (
        await agent.db
          .from("block_picks")
          .insert({ block_id: id, agent_id: agentId })
      ).error,
    ).not.toBeNull();
  });

  test("a full block can't be picked, and a cancelled block never counts as late", async () => {
    const id = await make({ p_spots: 1 });
    expect(
      (await agent.db.rpc("pick_block", { p_block: id })).error,
    ).toBeNull();
    // Only one agent is seeded, so another test account takes the one spot (written by the server).
    const id2 = await make({ p_spots: 1 });
    const fill = await secret.from("block_picks").insert({
      block_id: id2,
      agent_id: (
        await secret
          .from("profiles")
          .select("id")
          .eq("full_name", "Pat Pro (test)")
          .single()
      ).data!.id,
    });
    expect(fill.error).toBeNull();
    expect(
      (await agent.db.rpc("pick_block", { p_block: id2 })).error?.message,
    ).toMatch(/full/i);

    await leasing.db.rpc("cancel_showing_block", { p_block: id });
    const d = (await agent.db.rpc("drop_block", { p_block: id })).data as {
      late_drop: boolean;
    };
    expect(d.late_drop).toBe(false);
  });

  test("one agent can't see, drop or read another agent's pick", async () => {
    const other = await signedInAs("test.autoagent@example.com");
    const id = await make({ p_spots: 2 });
    expect(
      (await agent.db.rpc("pick_block", { p_block: id })).error,
    ).toBeNull();
    const home = (await other.db.rpc("agent_home")).data as {
      blocks: { id: string; mine: boolean; picked: number }[];
      picks: { block_id: string }[];
    };
    // The other agent sees a spot is taken, but not who took it, and not as theirs.
    expect(home.blocks.find((b) => b.id === id)).toMatchObject({
      mine: false,
      picked: 1,
    });
    expect(home.picks.some((p) => p.block_id === id)).toBe(false);
    expect(
      (await other.db.rpc("drop_block", { p_block: id })).error?.message,
    ).toMatch(/haven't picked/i);
    expect(
      (await other.db.from("block_picks").select("id").eq("block_id", id))
        .data ?? [],
    ).toEqual([]);
    // The first agent's pick is untouched.
    const mine = (await agent.db.rpc("agent_home")).data as {
      picks: { block_id: string }[];
    };
    expect(mine.picks.some((p) => p.block_id === id)).toBe(true);
  }, 60_000);
});

function baltimoreSameDay(a: Date, b: Date) {
  const f = (d: Date) =>
    d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  return f(a) === f(b);
}

describe("agents on the Team tab, license checks and leasing fees", () => {
  const madeBlocks: string[] = [];
  afterAll(async () => {
    for (const id of madeBlocks)
      await secret.from("block_picks").delete().eq("block_id", id);
  });

  test("only Admins see agents and check licenses", async () => {
    // License toggles use the automation-only agent, so Today's feed stays clean.
    const auto = await signedInAs("test.autoagent@example.com");
    for (const p of [ops, leasing, books, agent, owner]) {
      expect((await p.db.rpc("agents_list")).error?.message).toMatch(
        /only hbi admins/i,
      );
      expect(
        (
          await p.db.rpc("set_agent_license_checked", {
            p_agent: agent.id,
            p_checked: true,
          })
        ).error?.message,
      ).toMatch(/only hbi admins/i);
    }
    const list = (await admin.db.rpc("agents_list")).data as {
      user_id: string;
      license_number: string;
    }[];
    expect(list.find((a) => a.user_id === agent.id)?.license_number).toBe(
      "SAMPLE-000000",
    );
    expect(
      (
        await admin.db.rpc("set_agent_license_checked", {
          p_agent: owner.id,
          p_checked: true,
        })
      ).error?.message,
    ).toMatch(/not a showing agent/i);
    // Undo and redo: the agent can't pick while unchecked.
    expect(
      (
        await admin.db.rpc("set_agent_license_checked", {
          p_agent: auto.id,
          p_checked: false,
        })
      ).error,
    ).toBeNull();
    expect(
      ((await auto.db.rpc("agent_home")).data as { license_checked: boolean })
        .license_checked,
    ).toBe(false);
    expect(
      (
        await admin.db.rpc("set_agent_license_checked", {
          p_agent: auto.id,
          p_checked: true,
        })
      ).error,
    ).toBeNull();
    expect(
      ((await auto.db.rpc("agent_home")).data as { license_checked: boolean })
        .license_checked,
    ).toBe(true);
  });

  test("Admin records a SAMPLE fee once; it can't be changed; the right people see it", async () => {
    const day = (n: number) =>
      new Date(Date.now() - n * 86_400_000).toLocaleDateString("en-CA", {
        timeZone: "America/New_York",
      });
    const fee = (over: Record<string, unknown> = {}) => ({
      p_property: testProperty,
      p_unit: null,
      p_agent: agent.id,
      p_lease_signed: signed,
      p_rent_cleared: signed,
      p_fee_cents: 45000,
      p_note: "Automated test fee",
      ...over,
    });
    // Fee records are locked, so each run uses a fresh past date.
    const signed = day(30 + Math.floor(Math.random() * 3000));

    // Before the agent has a block here, they can't get the fee.
    const { data: b } = await leasing.db.rpc("create_showing_block", block());
    madeBlocks.push((b as { id: string }).id);
    await secret
      .from("block_picks")
      .delete()
      .eq("agent_id", agent.id)
      .in("block_id", madeBlocks);
    const others = (
      await admin.db.rpc("rental_agents", { p_property: testProperty })
    ).data as { agent_id: string }[];
    if (!others.some((a) => a.agent_id === agent.id)) {
      expect(
        (await admin.db.rpc("record_leasing_fee", fee())).error?.message,
      ).toMatch(/had a showing block/i);
    }
    // A picked block that hasn't happened yet doesn't count.
    expect(
      (await agent.db.rpc("pick_block", { p_block: (b as { id: string }).id }))
        .error,
    ).toBeNull();
    if (!others.some((a) => a.agent_id === agent.id)) {
      expect(
        (await admin.db.rpc("record_leasing_fee", fee())).error?.message,
      ).toMatch(/had a showing block/i);
    }
    // A block that already happened (written by the server, since past blocks can't be made in the app).
    const past = await secret
      .from("showing_blocks")
      .insert({
        property_id: testProperty,
        starts_at: new Date(Date.now() - 5 * 86_400_000).toISOString(),
        ends_at: new Date(
          Date.now() - 5 * 86_400_000 + 7_200_000,
        ).toISOString(),
        spots: 1,
        fee_cents: 45000,
        note: "Automated test block",
      })
      .select("id")
      .single();
    expect(past.error).toBeNull();
    madeBlocks.push(past.data!.id);
    expect(
      (
        await secret
          .from("block_picks")
          .insert({ block_id: past.data!.id, agent_id: agent.id })
      ).error,
    ).toBeNull();

    for (const p of [ops, leasing, books, agent, owner]) {
      expect(
        (await p.db.rpc("record_leasing_fee", fee())).error?.message,
      ).toMatch(/only hbi admins/i);
    }
    expect(
      (
        await admin.db.rpc(
          "record_leasing_fee",
          fee({ p_lease_signed: day(-2) }),
        )
      ).error?.message,
    ).toMatch(/future/i);
    expect(
      (
        await admin.db.rpc(
          "record_leasing_fee",
          fee({ p_rent_cleared: day(40 + 3000) }),
        )
      ).error?.message,
    ).toMatch(/on or after/i);

    const { data, error } = await admin.db.rpc("record_leasing_fee", fee());
    expect(error).toBeNull();
    const f = data as { id: string; sample: boolean; fee_cents: number };
    expect([f.sample, f.fee_cents]).toEqual([true, 45000]);
    expect(
      (await admin.db.rpc("record_leasing_fee", fee())).error?.message,
    ).toMatch(/already recorded/i);

    // Locked: not even the server key can change or delete it.
    expect(
      (
        await secret
          .from("leasing_fees")
          .update({ fee_cents: 1 })
          .eq("id", f.id)
      ).error,
    ).not.toBeNull();
    expect(
      (await secret.from("leasing_fees").delete().eq("id", f.id)).error,
    ).not.toBeNull();

    // Money staff and the agent see it; others can't.
    for (const p of [admin, books, agent]) {
      const rows = (await p.db.rpc("leasing_fees_list")).data as {
        id: string;
      }[];
      expect(rows.some((r) => r.id === f.id)).toBe(true);
    }
    for (const p of [ops, leasing, owner, tenant])
      expect((await p.db.rpc("leasing_fees_list")).error?.message).toMatch(
        /only money staff/i,
      );

    const log = (
      await admin.db
        .from("audit_log")
        .select("action, amount_cents")
        .contains("details", { fee_id: f.id })
    ).data!;
    expect(log).toEqual([{ action: "fee.recorded", amount_cents: 45000 }]);
  });
});
