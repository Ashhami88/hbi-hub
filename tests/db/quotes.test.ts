/**
 * Job board, Step A: quote jobs ("Take bids"). Jobs run on "Automated test
 * property" and are cancelled at the end. Fake money only.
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
const server = createClient(url, process.env.SUPABASE_SECRET_KEY!, noSession);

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
async function rpc<T>(
  p: Person,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await p.db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}
const rpcError = async (
  p: Person,
  fn: string,
  args: Record<string, unknown> = {},
) => (await p.db.rpc(fn, args)).error?.message;

let owner: Person,
  owner2: Person,
  pro: Person,
  pro2: Person,
  ops: Person,
  tenant: Person,
  agent: Person;
let propertyId: string, unitId: string;
const made: string[] = [];

type Job = {
  id: string;
  status: string;
  route: string;
  pro_id: string | null;
  pro_amount_cents: number;
  fee_cents: number;
  total_cents: number;
};
type Board = {
  job_id: string;
  kind: string;
  quote_count: number;
  my_quote_cents: number | null;
  pro_amount_cents: number | null;
};
type OwnerQuote = {
  quote_id: string;
  pro_id: string;
  pro_name: string;
  amount_cents: number;
  total_cents: number;
  picked: boolean;
};

async function quoteJob(title = "Test run: quote job") {
  const job = await rpc<Job>(owner, "request_repair", {
    p_property: propertyId,
    p_unit: unitId,
    p_issue: "other",
    p_tier: "standard",
    p_route: "take_bids",
    p_title: title,
  });
  made.push(job.id);
  return job;
}
const onBoard = async (p: Person, jobId: string) =>
  (await rpc<Board[]>(p, "job_board")).find((b) => b.job_id === jobId);
const ledger = async (jobId: string) =>
  (
    await server
      .from("ledger_entries")
      .select("kind, amount_cents")
      .eq("job_id", jobId)
  ).data!;

beforeAll(async () => {
  [owner, owner2, pro, pro2, ops, tenant, agent] = await Promise.all([
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.pro2@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.tenant@example.com"),
    signedInAs("test.agent@example.com"),
  ]);
  const prop = await server
    .from("properties")
    .select("id, units(id)")
    .eq("owner_id", owner.id)
    .eq("name", "Automated test property")
    .single();
  propertyId = prop.data!.id;
  unitId = (prop.data!.units as { id: string }[])[0].id;
}, 30_000);

afterAll(async () => {
  for (const id of made)
    await owner.db.rpc("cancel_job", { p_job: id, p_reason: "Test clean-up" });
});

describe("quote jobs (Take bids)", () => {
  test("a quote job charges nothing and shows on the Job board, not in Offers", async () => {
    const job = await quoteJob();
    expect(job).toMatchObject({
      status: "quoting",
      route: "take_bids",
      total_cents: 0,
    });
    expect(await ledger(job.id)).toEqual([]);
    expect(await onBoard(pro, job.id)).toMatchObject({
      kind: "quote",
      quote_count: 0,
      my_quote_cents: null,
      pro_amount_cents: null,
    });
    const offers = await rpc<{ job_id: string }[]>(pro, "list_open_offers");
    expect(offers.some((o) => o.job_id === job.id)).toBe(false);
    for (const p of [owner, tenant, agent, ops])
      expect(await rpcError(p, "job_board")).toMatch(/only pros/i);
    expect(
      await rpcError(owner, "request_repair", {
        p_property: propertyId,
        p_unit: unitId,
        p_issue: "other",
        p_tier: "standard",
        p_route: "take_bids",
        p_pro: pro.id,
      }),
    ).toMatch(/goes to all pros/i);
  }, 60_000);

  test("pros quote within the rules and never see each other's prices", async () => {
    const job = await quoteJob();
    for (const bad of [2000, 500100, 12050])
      expect(
        await rpcError(pro, "send_quote", {
          p_job: job.id,
          p_amount_cents: bad,
        }),
      ).toMatch(/between \$25 and \$5,000/i);
    for (const p of [owner, tenant, agent])
      expect(
        await rpcError(p, "send_quote", {
          p_job: job.id,
          p_amount_cents: 20000,
        }),
      ).toMatch(/only pros/i);
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 30000 });
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 25000 }); // change it
    await rpc(pro2, "send_quote", { p_job: job.id, p_amount_cents: 28000 });
    expect(await onBoard(pro, job.id)).toMatchObject({
      quote_count: 2,
      my_quote_cents: 25000,
    });
    expect(await onBoard(pro2, job.id)).toMatchObject({
      quote_count: 2,
      my_quote_cents: 28000,
    });
    // Table reads: a pro sees only their own quote; another owner sees none.
    const seen = (
      await pro2.db.from("job_quotes").select("pro_id").eq("job_id", job.id)
    ).data!;
    expect(seen.map((q) => q.pro_id)).toEqual([pro2.id]);
    expect(
      (await owner2.db.from("job_quotes").select("id").eq("job_id", job.id))
        .data,
    ).toEqual([]);
    expect(
      await rpcError(owner2, "job_quotes_for_owner", { p_job: job.id }),
    ).toMatch(/not found/i);
    expect(
      await rpcError(pro, "job_quotes_for_owner", { p_job: job.id }),
    ).toMatch(/not found/i);
    // The owner (and HBI job staff) see both, cheapest first, with the fee added.
    const quotes = await rpc<OwnerQuote[]>(owner, "job_quotes_for_owner", {
      p_job: job.id,
    });
    expect(
      quotes.map((q) => [q.pro_id, q.amount_cents, q.total_cents]),
    ).toEqual([
      [pro.id, 25000, 27500],
      [pro2.id, 28000, 30800],
    ]);
    expect(quotes[0].pro_name).toMatch(/\(test\)/);
    expect(
      await rpcError(ops, "job_quotes_for_owner", { p_job: job.id }),
    ).toBeUndefined();
  }, 60_000);

  test("the owner picks, pays, and the job goes straight to that pro", async () => {
    const job = await quoteJob();
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 25000 });
    await rpc(pro2, "send_quote", { p_job: job.id, p_amount_cents: 28000 });
    const [, theirs] = await rpc<OwnerQuote[]>(owner, "job_quotes_for_owner", {
      p_job: job.id,
    });
    expect(
      await rpcError(owner2, "pick_quote", {
        p_job: job.id,
        p_quote: theirs.quote_id,
      }),
    ).toMatch(/only the owner/i);
    const picked = await rpc<Job>(owner, "pick_quote", {
      p_job: job.id,
      p_quote: theirs.quote_id,
    });
    expect(picked).toMatchObject({
      status: "awaiting_payment",
      pro_amount_cents: 28000,
      fee_cents: 2800,
      total_cents: 30800,
      pro_id: null,
    });
    expect(await ledger(job.id)).toEqual([]);
    expect(
      await rpcError(owner, "pick_quote", {
        p_job: job.id,
        p_quote: theirs.quote_id,
      }),
    ).toMatch(/already picked/i);
    expect(
      await rpcError(pro, "send_quote", {
        p_job: job.id,
        p_amount_cents: 20000,
      }),
    ).toMatch(/no longer taking quotes/i);
    expect(await onBoard(pro, job.id)).toBeUndefined();

    const paid = await rpc<Job>(owner, "pay_job", { p_job: job.id });
    expect(paid).toMatchObject({ status: "accepted", pro_id: pro2.id });
    expect(await ledger(job.id)).toEqual([
      { kind: "hold", amount_cents: 30800 },
    ]);
    // Nobody else can take it.
    expect(await rpcError(pro, "accept_offer", { p_job: job.id })).toMatch(
      /already took/i,
    );

    const mine = async (p: Person) =>
      (await rpc<{ job_id: string; outcome: string }[]>(p, "my_quotes")).find(
        (q) => q.job_id === job.id,
      )?.outcome;
    expect(await mine(pro2)).toBe("picked");
    expect(await mine(pro)).toBe("not_picked");
  }, 60_000);

  test("a quote under the auto-approve limit is held at once when picked", async () => {
    const job = await quoteJob();
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 5000 }); // $55 with fee, under the $75 limit
    const [q] = await rpc<OwnerQuote[]>(owner, "job_quotes_for_owner", {
      p_job: job.id,
    });
    const picked = await rpc<Job>(owner, "pick_quote", {
      p_job: job.id,
      p_quote: q.quote_id,
    });
    expect(picked).toMatchObject({
      status: "accepted",
      pro_id: pro.id,
      total_cents: 5500,
    });
    expect(await ledger(job.id)).toEqual([
      { kind: "hold", amount_cents: 5500 },
    ]);
  }, 60_000);

  test("after 24 hours quotes close; the owner can still pick, switch or cancel for free", async () => {
    const job = await quoteJob();
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 20000 });
    await server
      .from("jobs")
      .update({ quotes_close_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("id", job.id);
    expect(
      await rpcError(pro2, "send_quote", {
        p_job: job.id,
        p_amount_cents: 20000,
      }),
    ).toMatch(/closed/i);
    expect(await onBoard(pro2, job.id)).toBeUndefined();
    const mine = (
      await rpc<{ job_id: string; outcome: string }[]>(pro, "my_quotes")
    ).find((q) => q.job_id === job.id);
    expect(mine?.outcome).toBe("closed");

    const switched = await rpc<Job>(owner, "switch_quote_job", {
      p_job: job.id,
      p_route: "name_price",
      p_named_price_cents: 15000,
    });
    expect(switched).toMatchObject({
      status: "awaiting_payment",
      route: "name_price",
      pro_amount_cents: 15000,
      total_cents: 16500,
    });

    const other = await quoteJob();
    const cancelled = await rpc<Job>(owner, "cancel_job", {
      p_job: other.id,
      p_reason: "Test",
    });
    expect(cancelled.status).toBe("cancelled");
    expect(await ledger(other.id)).toEqual([]);
  }, 60_000);

  test("only the job's owner can pick or switch; owners and tenants have no quote list", async () => {
    const job = await quoteJob();
    await rpc(pro, "send_quote", { p_job: job.id, p_amount_cents: 20000 });
    const [q] = await rpc<OwnerQuote[]>(owner, "job_quotes_for_owner", {
      p_job: job.id,
    });
    for (const p of [owner2, pro, pro2, tenant, agent]) {
      expect(
        await rpcError(p, "pick_quote", { p_job: job.id, p_quote: q.quote_id }),
      ).toBeTruthy();
      expect(
        await rpcError(p, "switch_quote_job", {
          p_job: job.id,
          p_route: "open_call",
          p_named_price_cents: null,
        }),
      ).toBeTruthy();
    }
    for (const p of [owner, tenant, agent])
      expect(await rpcError(p, "my_quotes", {})).toMatch(/only pros/i);
    // Nothing changed: still taking quotes, no money moved.
    const { data } = await server
      .from("jobs")
      .select("status")
      .eq("id", job.id)
      .single();
    expect(data!.status).toBe("quoting");
    expect(await ledger(job.id)).toEqual([]);
  }, 60_000);
});
