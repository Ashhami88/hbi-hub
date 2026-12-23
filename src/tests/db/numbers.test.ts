/**
 * Job and block numbers, and the "already open" look-ups (founder, 2026-12-18).
 * Jobs run on "Automated test property" and are cancelled at the end.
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

let owner: Person, owner2: Person, leasing: Person, agent: Person;
let propertyId: string, unitId: string;
const made: string[] = [];

beforeAll(async () => {
  [owner, owner2, leasing, agent] = await Promise.all([
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.leasing@example.com"),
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

describe("job numbers", () => {
  test("each job gets its own number, and an open copy is found by place and problem", async () => {
    const ask = () =>
      owner.db.rpc("request_repair", {
        p_property: propertyId,
        p_unit: unitId,
        p_issue: "appliance",
        p_tier: "standard",
        p_route: "name_price",
        p_named_price_cents: 20000,
        p_title: "Test run: numbers",
      });
    const a = (await ask()).data as { id: string; job_no: number };
    made.push(a.id);
    expect(a.job_no).toBeGreaterThanOrEqual(1001);
    const found = (
      await owner.db.rpc("open_duplicate_job", {
        p_property: propertyId,
        p_unit: unitId,
        p_issue: "appliance",
      })
    ).data as { job_no: number }[];
    expect(found[0].job_no).toBeGreaterThanOrEqual(a.job_no);
    const b = (await ask()).data as { id: string; job_no: number };
    made.push(b.id);
    expect(b.job_no).not.toBe(a.job_no);
    // Another owner can't look at this property.
    expect(
      (
        await owner2.db.rpc("open_duplicate_job", {
          p_property: propertyId,
          p_unit: unitId,
          p_issue: "appliance",
        })
      ).error?.message,
    ).toMatch(/not yours/i);
  }, 60_000);
});

describe("block numbers", () => {
  test("only Admin and Leasing can look for an overlapping block", async () => {
    const day = new Date(Date.now() + 3 * 86_400_000).toLocaleDateString(
      "en-CA",
      { timeZone: "America/New_York" },
    );
    const args = {
      p_property: propertyId,
      p_unit: null,
      p_day: day,
      p_start: "10:00",
      p_end: "12:00",
    };
    expect((await leasing.db.rpc("overlapping_block", args)).error).toBeNull();
    for (const p of [owner, agent])
      expect(
        (await p.db.rpc("overlapping_block", args)).error?.message,
      ).toMatch(/admin or leasing/i);
    const { data } = await server
      .from("showing_blocks")
      .select("block_no")
      .limit(1);
    if (data?.length) expect(data[0].block_no).toBeGreaterThanOrEqual(101);
  }, 60_000);
});
