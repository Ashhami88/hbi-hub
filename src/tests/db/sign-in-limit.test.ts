/**
 * Wrong-password limit per person (Phase 8 security review). Uses a made-up key,
 * so no real account is ever locked.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const server = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const key = createHash("sha256")
  .update(`nobody-${randomUUID()}@example.com`)
  .digest("hex");

let tenant: SupabaseClient;
const signedOut = createClient(url, publishableKey, {
  auth: { persistSession: false },
});

beforeAll(async () => {
  tenant = createClient(url, publishableKey, {
    auth: { persistSession: false },
  });
  const { error } = await tenant.auth.signInWithPassword({
    email: "test.tenant@example.com",
    password: process.env.TEST_USER_PASSWORD!,
  });
  if (error) throw error;
});
afterAll(async () => {
  await server.rpc("sign_in_ok", { p_key: key });
});

describe("wrong-password limit", () => {
  test("4 wrong tries are fine; the 5th locks that email for about 15 minutes", async () => {
    for (let i = 0; i < 4; i++)
      expect(
        (await server.rpc("sign_in_failed", { p_key: key })).error,
      ).toBeNull();
    expect((await server.rpc("sign_in_wait", { p_key: key })).data).toBe(0);
    await server.rpc("sign_in_failed", { p_key: key });
    const wait = (await server.rpc("sign_in_wait", { p_key: key }))
      .data as number;
    expect(wait).toBeGreaterThan(14 * 60);
    expect(wait).toBeLessThanOrEqual(15 * 60);
  });

  test("another email isn't affected", async () => {
    const other = createHash("sha256")
      .update(`other-${randomUUID()}`)
      .digest("hex");
    expect((await server.rpc("sign_in_wait", { p_key: other })).data).toBe(0);
  });

  test("signed-in people and visitors can't read, add or clear the counter", async () => {
    for (const who of [tenant, signedOut]) {
      for (const fn of ["sign_in_wait", "sign_in_failed", "sign_in_ok"])
        expect((await who.rpc(fn, { p_key: key })).error?.message).toMatch(
          /permission denied/i,
        );
      const { data } = await who.from("sign_in_tries").select("key_hash");
      expect(data ?? []).toEqual([]);
    }
    // The lock is still there.
    expect(
      (await server.rpc("sign_in_wait", { p_key: key })).data,
    ).toBeGreaterThan(0);
  });

  test("a right password clears it", async () => {
    await server.rpc("sign_in_ok", { p_key: key });
    expect((await server.rpc("sign_in_wait", { p_key: key })).data).toBe(0);
  });
});
