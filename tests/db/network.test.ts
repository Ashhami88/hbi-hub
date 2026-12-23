/**
 * Phase 7, Step E: the HBI Network and "Request this pro". Jobs run on
 * "Automated test property" and are cancelled at the end.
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
  pro: Person,
  pro2: Person,
  ops: Person,
  leasing: Person,
  tenant: Person,
  agent: Person;
let propertyId: string, unitId: string;
const made: string[] = [];

async function requestedJob(tier = "standard") {
  const job = await rpc<{ id: string; requested_pro_id: string }>(
    owner,
    "request_repair",
    {
      p_property: propertyId,
      p_unit: unitId,
      p_issue: "leak",
      p_tier: tier,
      p_route: "name_price",
      p_named_price_cents: 20000,
      p_title: "Test run: request this pro",
      p_pro: pro.id,
    },
  );
  made.push(job.id);
  return job;
}
const offered = async (p: Person, jobId: string) =>
  (await rpc<{ job_id: string }[]>(p, "list_open_offers")).some(
    (o) => o.job_id === jobId,
  );
const status = async (jobId: string) =>
  (
    await rpc<
      { pro_name: string; live: boolean; ended_reason: string | null }[]
    >(owner, "pro_request_status", { p_job: jobId })
  )[0];

beforeAll(async () => {
  [owner, pro, pro2, ops, leasing, tenant, agent] = await Promise.all([
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.pro2@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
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

describe("the HBI Network", () => {
  test("owners and HBI job staff can browse; others can't", async () => {
    const list = await rpc<{ user_id: string; jobs_done: number }[]>(
      owner,
      "network_pros",
    );
    expect(list.some((p) => p.user_id === pro.id)).toBe(true);
    expect(await rpcError(ops, "network_pros")).toBeUndefined();
    for (const p of [pro, leasing, tenant, agent]) {
      expect(await rpcError(p, "network_pros")).toMatch(
        /for owners and the hbi team/i,
      );
      expect(await rpcError(p, "network_reviews", { p_pro: pro.id })).toMatch(
        /for owners and the hbi team/i,
      );
    }
    // Test-property jobs and reviews never count.
    const reviews = await rpc<{ who: string }[]>(owner, "network_reviews", {
      p_pro: pro.id,
    });
    expect(reviews.every((r) => /^Owner, \d+ units?$/.test(r.who))).toBe(true);
  });

  test("only Network pros can be requested", async () => {
    expect(
      await rpcError(owner, "request_repair", {
        p_property: propertyId,
        p_unit: unitId,
        p_issue: "leak",
        p_tier: "standard",
        p_route: "name_price",
        p_named_price_cents: 20000,
        p_pro: agent.id,
      }),
    ).toMatch(/not on the hbi network/i);
  });
});

describe("Request this pro", () => {
  test("the requested pro gets it first; if they pass, everyone does", async () => {
    const job = await requestedJob();
    expect(job.requested_pro_id).toBe(pro.id);
    expect((await status(job.id)).live).toBe(true);
    await rpc(owner, "pay_job", { p_job: job.id });

    expect(await offered(pro, job.id)).toBe(true);
    expect(await offered(pro2, job.id)).toBe(false);
    expect(await rpcError(pro2, "accept_offer", { p_job: job.id })).toMatch(
      /asked another pro first/i,
    );

    await rpc(pro, "decline_offer", { p_job: job.id });
    expect(await status(job.id)).toMatchObject({
      live: false,
      ended_reason: "declined",
    });
    expect(await offered(pro2, job.id)).toBe(true);
    expect(
      (await rpc<{ pro_id: string }>(pro2, "accept_offer", { p_job: job.id }))
        .pro_id,
    ).toBe(pro2.id);
    const log = (
      await server
        .from("audit_log")
        .select("action")
        .eq("job_id", job.id)
        .eq("action", "request.declined")
    ).data!;
    expect(log).toHaveLength(1);
  }, 60_000);

  test("after the window, it goes to everyone", async () => {
    const job = await requestedJob();
    await rpc(owner, "pay_job", { p_job: job.id });
    expect(await offered(pro2, job.id)).toBe(false);
    await server
      .from("jobs")
      .update({ paid_at: new Date(Date.now() - 13 * 3_600_000).toISOString() })
      .eq("id", job.id);
    expect(await offered(pro2, job.id)).toBe(true);
    expect(await status(job.id)).toMatchObject({
      live: false,
      ended_reason: "timed_out",
    });
  }, 60_000);

  test("Urgent gets a 2-hour first look; the requested pro can accept", async () => {
    const job = await requestedJob("urgent");
    await rpc(owner, "pay_job", { p_job: job.id });
    await server
      .from("jobs")
      .update({ paid_at: new Date(Date.now() - 1 * 3_600_000).toISOString() })
      .eq("id", job.id);
    expect(await offered(pro2, job.id)).toBe(false);
    expect(
      (await rpc<{ pro_id: string }>(pro, "accept_offer", { p_job: job.id }))
        .pro_id,
    ).toBe(pro.id);
    expect((await status(job.id)).ended_reason).toBeNull();
  }, 60_000);
});
