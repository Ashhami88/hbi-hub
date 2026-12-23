/**
 * Live pro map, Step A (docs/plans/live-map.md), against the real (test-data-only)
 * database with the PUBLIC key, as the app does. Jobs are made by test.autoowner on
 * "Automated test property", in test.autotenant's unit, and cancelled at the end.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;
const password = process.env.TEST_USER_PASSWORD!;

type Person = { db: SupabaseClient; id: string };
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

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
async function rpcError(
  p: Person,
  fn: string,
  args: Record<string, unknown> = {},
) {
  const { error } = await p.db.rpc(fn, args);
  return error?.message ?? null;
}

type Trip = {
  job_id: string;
  pro_first_name: string;
  lat: number | null;
  lng: number | null;
  home_lat: number | null;
};

let owner: Person,
  pro: Person,
  pro2: Person,
  tenant: Person,
  otherTenant: Person,
  admin: Person,
  ops: Person,
  leasing: Person,
  agent: Person;
let server: SupabaseClient;
let propertyId: string, unitId: string;
const made: string[] = [];

async function acceptedJob(): Promise<string> {
  const job = await rpc<{ id: string }>(owner, "request_repair", {
    p_property: propertyId,
    p_unit: unitId,
    p_issue: "leak",
    p_tier: "standard",
    p_route: "name_price",
    p_named_price_cents: 20000,
    p_title: "Test run: trip",
  });
  made.push(job.id);
  await rpc(owner, "pay_job", { p_job: job.id });
  await rpc(pro, "accept_offer", { p_job: job.id });
  return job.id;
}
const spot = (job: string, lat = 39.301, lng = -76.59) => ({
  p_job: job,
  p_lat: lat,
  p_lng: lng,
  p_accuracy_m: 20,
});
const stored = async (job: string) =>
  (await server.from("pro_trip_spots").select("job_id").eq("job_id", job))
    .data ?? [];

beforeAll(async () => {
  [owner, pro, pro2, tenant, otherTenant, admin, ops, leasing, agent] =
    await Promise.all([
      signedInAs("test.autoowner@example.com"),
      signedInAs("test.pro@example.com"),
      signedInAs("test.pro2@example.com"),
      signedInAs("test.autotenant@example.com"),
      signedInAs("test.tenant@example.com"),
      signedInAs("test.team@example.com"),
      signedInAs("test.ops@example.com"),
      signedInAs("test.leasing@example.com"),
      signedInAs("test.agent@example.com"),
    ]);
  server = createClient(url, secretKey, noSession);
  const r = await server
    .from("residents")
    .select("unit_id, units(property_id)")
    .eq("user_id", tenant.id)
    .single();
  if (r.error) throw new Error("Run npm run seed first.");
  unitId = r.data.unit_id;
  propertyId = (r.data.units as unknown as { property_id: string }).property_id;
});

afterAll(async () => {
  for (const id of made)
    await owner.db.rpc("cancel_job", { p_job: id, p_reason: "Test cleanup" });
});

describe("live pro map: who can send a spot", () => {
  test("only the job's pro, only after On my way, before check-in", async () => {
    const job = await acceptedJob();
    expect(await rpcError(pro, "send_trip_spot", spot(job))).toMatch(
      /between On my way and check-in/,
    );
    expect(await rpcError(pro2, "start_trip", { p_job: job })).toMatch(
      /not your job/,
    );
    expect(await rpcError(owner, "start_trip", { p_job: job })).toMatch(
      /not your job/,
    );
    await rpc(pro, "start_trip", { p_job: job });
    expect(await rpcError(pro2, "send_trip_spot", spot(job))).toMatch(
      /not your job/,
    );
    expect(await rpcError(pro, "send_trip_spot", spot(job, 200, 0))).toMatch(
      /not a map spot/,
    );
    await rpc(pro, "send_trip_spot", spot(job));
    await rpc(pro, "send_trip_spot", spot(job, 39.305, -76.585));
    expect(await stored(job)).toHaveLength(1); // the latest spot only, no trail

    // The trip start is in the audit log.
    const log = await server
      .from("audit_log")
      .select("action")
      .eq("job_id", job)
      .eq("action", "job.on_my_way");
    expect(log.data).toHaveLength(1);
  });
});

describe("live pro map: who can see it", () => {
  test("the job's tenant and HBI Admin/Operations; nobody else", async () => {
    const job = await acceptedJob();
    await rpc(pro, "start_trip", { p_job: job });
    await rpc(pro, "send_trip_spot", spot(job));

    for (const p of [tenant, admin, ops]) {
      const rows = await rpc<Trip[]>(p, "job_trip", { p_job: job });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ lat: 39.301, lng: -76.59 });
      expect(rows[0].pro_first_name).not.toContain(" "); // first name only
    }
    // Founder decision B: not the owner. Nor another tenant, leasing, an agent or another pro.
    for (const p of [owner, otherTenant, leasing, agent, pro2]) {
      expect(await rpcError(p, "job_trip", { p_job: job })).toMatch(
        /Only this job's tenant or HBI/,
      );
    }
    // Nobody reads the table directly.
    for (const p of [tenant, admin, pro, owner]) {
      const { data } = await p.db.from("pro_trip_spots").select("*");
      expect(data ?? []).toHaveLength(0);
    }
    expect(
      (
        await pro.db
          .from("pro_trip_spots")
          .insert({ job_id: job, pro_id: pro.id, lat: 1, lng: 1 })
      ).error,
    ).not.toBeNull();
  });
});

describe("live pro map: the spot is deleted when the trip ends", () => {
  test("check-in deletes it and stops sharing; the times stay", async () => {
    const job = await acceptedJob();
    await rpc(pro, "start_trip", { p_job: job });
    await rpc(pro, "send_trip_spot", spot(job));
    await rpc(pro, "check_in", { p_job: job });
    expect(await stored(job)).toHaveLength(0);
    expect(await rpc<Trip[]>(tenant, "job_trip", { p_job: job })).toHaveLength(
      0,
    );
    expect(await rpcError(pro, "send_trip_spot", spot(job))).toMatch(
      /between On my way and check-in/,
    );
    const j = await server
      .from("jobs")
      .select("on_my_way_at, checked_in_at")
      .eq("id", job)
      .single();
    expect(j.data?.on_my_way_at).not.toBeNull();
    expect(j.data?.checked_in_at).not.toBeNull();
  });

  test("cancelling deletes it", async () => {
    const job = await acceptedJob();
    await rpc(pro, "start_trip", { p_job: job });
    await rpc(pro, "send_trip_spot", spot(job));
    await rpc(owner, "cancel_job", { p_job: job, p_reason: "Test run" });
    expect(await stored(job)).toHaveLength(0);
  });

  test("spots older than 12 hours are cleared and never shown", async () => {
    const job = await acceptedJob();
    await rpc(pro, "start_trip", { p_job: job });
    await rpc(pro, "send_trip_spot", spot(job));
    await server
      .from("pro_trip_spots")
      .update({
        recorded_at: new Date(Date.now() - 13 * 3_600_000).toISOString(),
      })
      .eq("job_id", job);
    const rows = await rpc<Trip[]>(admin, "job_trip", { p_job: job });
    expect(rows[0].lat).toBeNull(); // the trip shows, but the old spot does not
    expect(await rpcError(admin, "purge_old_trip_spots")).not.toBeNull(); // the system's job, not a person's
    const { data } = await server.rpc("purge_old_trip_spots");
    expect(data).toBeGreaterThanOrEqual(1);
    expect(await stored(job)).toHaveLength(0);
  });
});
