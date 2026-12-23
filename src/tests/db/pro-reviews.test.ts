/**
 * Phase 7, Step D: pro checks and owner reviews. Jobs run on "Automated test
 * property" (owned by the auto-owner test account).
 */
import { beforeAll, describe, expect, test } from "vitest";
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
  admin: Person,
  ops: Person,
  leasing: Person;
let propertyId: string, unitId: string;

async function approvedJob() {
  const job = await rpc<{ id: string }>(owner, "request_repair", {
    p_property: propertyId,
    p_unit: unitId,
    p_issue: "leak",
    p_tier: "standard",
    p_route: "name_price",
    p_named_price_cents: 20000,
    p_title: "Test run: review the pro",
  });
  await rpc(owner, "pay_job", { p_job: job.id });
  await rpc(pro, "accept_offer", { p_job: job.id });
  await rpc(pro, "check_in", { p_job: job.id });
  await rpc(pro, "add_job_photo", {
    p_job: job.id,
    p_kind: "before",
    p_path: `jobs/${job.id}/before.jpg`,
  });
  await rpc(pro, "add_job_photo", {
    p_job: job.id,
    p_kind: "after",
    p_path: `jobs/${job.id}/after.jpg`,
  });
  await rpc(pro, "close_job", { p_job: job.id });
  return job.id;
}

beforeAll(async () => {
  [owner, owner2, pro, admin, ops, leasing] = await Promise.all([
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.owner2@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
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

describe("pro checks", () => {
  test("only Admins see and set them", async () => {
    for (const p of [ops, leasing, owner, pro]) {
      expect(await rpcError(p, "pros_list")).toMatch(/only hbi admins/i);
      expect(
        await rpcError(p, "set_pro_check", {
          p_pro: pro.id,
          p_check: "insured",
          p_on: true,
        }),
      ).toMatch(/only hbi admins/i);
    }
    expect(
      await rpcError(admin, "set_pro_check", {
        p_pro: pro.id,
        p_check: "taxes",
        p_on: true,
      }),
    ).toMatch(/unknown check/i);
    const before = (
      await rpc<{ user_id: string; insured_checked_at: string | null }[]>(
        admin,
        "pros_list",
      )
    ).find((p) => p.user_id === pro.id)!;
    await rpc(admin, "set_pro_check", {
      p_pro: pro.id,
      p_check: "insured",
      p_on: !before.insured_checked_at,
    });
    const after = (
      await rpc<{ user_id: string; insured_checked_at: string | null }[]>(
        admin,
        "pros_list",
      )
    ).find((p) => p.user_id === pro.id)!;
    expect(!!after.insured_checked_at).toBe(!before.insured_checked_at);
    await rpc(admin, "set_pro_check", {
      p_pro: pro.id,
      p_check: "insured",
      p_on: !!before.insured_checked_at,
    }); // put it back
    // Pros can't set their own checks directly.
    expect(
      (
        await pro.db
          .from("pro_profiles")
          .update({ insured_checked_at: new Date().toISOString() })
          .eq("user_id", pro.id)
          .select()
      ).data ?? [],
    ).toEqual([]);
  });
});

describe("owner reviews", () => {
  test("only after approval, only by that owner, once, and locked", async () => {
    const jobId = await approvedJob();
    const args = {
      p_job: jobId,
      p_stars: 5,
      p_hire_again: true,
      p_note: "Automated test review",
    };
    expect(await rpcError(owner, "review_pro", args)).toMatch(
      /once the work is approved/i,
    );
    await rpc(owner, "approve_job", { p_job: jobId });

    expect(await rpcError(owner2, "review_pro", args)).toMatch(
      /only the owner/i,
    );
    expect(await rpcError(pro, "review_pro", args)).toMatch(/only the owner/i);
    expect(
      await rpcError(owner, "review_pro", { ...args, p_stars: 6 }),
    ).toMatch(/1 to 5 stars/i);

    const r = await rpc<{ id: string; pro_id: string; stars: number }>(
      owner,
      "review_pro",
      args,
    );
    expect([r.pro_id, r.stars]).toEqual([pro.id, 5]);
    expect(await rpcError(owner, "review_pro", args)).toMatch(/already rated/i);

    // Locked, even for the server key.
    expect(
      (await server.from("pro_reviews").update({ stars: 1 }).eq("id", r.id))
        .error,
    ).not.toBeNull();
    expect(
      (await server.from("pro_reviews").delete().eq("id", r.id)).error,
    ).not.toBeNull();

    // The owner and job staff see it; another owner and the pro don't (yet).
    expect(
      (await owner.db.from("pro_reviews").select("id").eq("id", r.id)).data,
    ).toHaveLength(1);
    expect(
      (await ops.db.from("pro_reviews").select("id").eq("id", r.id)).data,
    ).toHaveLength(1);
    for (const p of [owner2, pro, leasing])
      expect(
        (await p.db.from("pro_reviews").select("id").eq("id", r.id)).data,
      ).toEqual([]);

    const log = (
      await server
        .from("audit_log")
        .select("action")
        .eq("job_id", jobId)
        .eq("action", "pro.reviewed")
    ).data!;
    expect(log).toHaveLength(1);
  }, 60_000);

  test("ratings close 7 days after approval", async () => {
    const jobId = await approvedJob();
    await rpc(owner, "approve_job", { p_job: jobId });
    await server
      .from("jobs")
      .update({
        reviewed_at: new Date(Date.now() - 8 * 86_400_000).toISOString(),
      })
      .eq("id", jobId);
    expect(
      await rpcError(owner, "review_pro", {
        p_job: jobId,
        p_stars: 4,
        p_hire_again: true,
      }),
    ).toMatch(/open for 7 days/i);
  }, 60_000);
});
