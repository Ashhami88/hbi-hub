/**
 * Marketing: only Admin, Full Access and Marketing members can read or change
 * the three marketing tables or the counts function. Everyone else gets
 * nothing. Each test cleans up after itself.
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

async function signedInAs(email: string): Promise<SupabaseClient> {
  const db = createClient(url, publishableKey, noSession);
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return db;
}

let admin: SupabaseClient, ops: SupabaseClient, tenant: SupabaseClient;
const made: string[] = [];

beforeAll(async () => {
  [admin, ops, tenant] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.tenant@example.com"),
  ]);
});

afterAll(async () => {
  for (const id of made) await admin.from("marketing_campaigns").delete().eq("id", id);
});

describe("marketing access", () => {
  test("admin can add and read a campaign", async () => {
    const { data, error } = await admin
      .from("marketing_campaigns")
      .insert({ name: "TEST campaign", status: "active", reach: 10, leads: 1 })
      .select("id")
      .single();
    expect(error).toBeNull();
    made.push(data!.id);
    const read = await admin.from("marketing_campaigns").select("id").eq("id", data!.id);
    expect(read.data).toHaveLength(1);
  });

  test("people outside Marketing see nothing and cannot add", async () => {
    for (const person of [ops, tenant]) {
      const read = await person.from("marketing_campaigns").select("id");
      expect(read.data ?? []).toHaveLength(0);
      const add = await person.from("marketing_tasks").insert({ title: "nope" });
      expect(add.error).not.toBeNull();
    }
  });

  test("the counts function gives admin numbers and others nothing", async () => {
    const a = await admin.rpc("marketing_summary");
    expect(a.data).toHaveProperty("leads_needs_person");
    const o = await ops.rpc("marketing_summary");
    expect(o.data).toBeNull();
  });

  test("bad values are refused", async () => {
    const bad = await admin.from("marketing_campaigns").insert({ name: "x", status: "bogus" });
    expect(bad.error).not.toBeNull();
    const neg = await admin.from("marketing_campaigns").insert({ name: "x", reach: -5 });
    expect(neg.error).not.toBeNull();
  });
});
