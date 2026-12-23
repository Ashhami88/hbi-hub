/**
 * The property map on Today (docs/plans/map.md): only HBI Admin and Operations see
 * the pins, the automated test property never shows, and each pin carries its open jobs.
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

async function signedInAs(email: string): Promise<SupabaseClient> {
  const db = createClient(url, publishableKey, noSession);
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error)
    throw new Error(
      `Could not sign in as ${email}: ${error.message}. Run npm run seed.`,
    );
  return db;
}

type Pin = {
  property_id: string;
  name: string;
  lat: number;
  lng: number;
  open_job_ids: string[];
};
const who: Record<string, SupabaseClient> = {};

beforeAll(async () => {
  const emails = {
    admin: "test.team@example.com",
    ops: "test.ops@example.com",
    leasing: "test.leasing@example.com",
    books: "test.books@example.com",
    owner: "test.owner@example.com",
    pro: "test.pro@example.com",
    tenant: "test.tenant@example.com",
    agent: "test.agent@example.com",
  };
  for (const [k, e] of Object.entries(emails)) who[k] = await signedInAs(e);
}, 60_000);

describe("property map", () => {
  test("Admin and Operations see sample pins, never the test property", async () => {
    for (const k of ["admin", "ops"]) {
      const { data, error } = await who[k].rpc("map_properties");
      expect(error).toBeNull();
      const pins = data as Pin[];
      expect(pins.length).toBeGreaterThan(0);
      expect(pins.some((p) => p.name === "Automated test property")).toBe(
        false,
      );
      for (const p of pins) {
        expect(p.lat).toBeGreaterThan(39);
        expect(p.lat).toBeLessThan(40);
        expect(p.lng).toBeLessThan(-76);
      }
    }
  }, 30_000);

  test("everyone else is refused", async () => {
    for (const k of ["leasing", "books", "owner", "pro", "tenant", "agent"]) {
      const { error } = await who[k].rpc("map_properties");
      expect(error?.message, k).toMatch(/only hbi admin or operations/i);
    }
  }, 30_000);

  test("each pin lists exactly that property's open jobs", async () => {
    const pins = (await who.admin.rpc("map_properties")).data as Pin[];
    const open = [
      "quoting",
      "awaiting_payment",
      "open",
      "accepted",
      "checked_in",
      "in_review",
      "disputed",
    ];
    for (const p of pins) {
      const { data } = await server
        .from("jobs")
        .select("id")
        .eq("property_id", p.property_id)
        .in("status", open);
      expect([...p.open_job_ids].sort()).toEqual(
        (data ?? []).map((j) => j.id).sort(),
      );
    }
  }, 30_000);

  test("map spots must be real latitude and longitude", async () => {
    const { data } = await server
      .from("properties")
      .select("id")
      .eq("name", "Automated test property")
      .single();
    const bad = await server
      .from("properties")
      .update({ map_lat: 123 })
      .eq("id", data!.id);
    expect(bad.error?.message).toMatch(/check constraint/i);
  }, 30_000);
});
