/**
 * Phase 6, Step B: sending announcements, notices and forms. Test updates go
 * to "Automated test property · Unit T" only. Updates can never be deleted,
 * so test runs leave a trail there.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;
const password = process.env.TEST_USER_PASSWORD!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

type Person = { db: SupabaseClient; id: string };
async function signedInAs(email: string): Promise<Person> {
  const db = createClient(url, publishableKey, noSession);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return { db, id: data.user.id };
}

let admin: Person, ops: Person, leasing: Person, books: Person, tenant: Person, autoTenant: Person, owner: Person;
let unitT: string;
type Sent = { id: string; recipients: number; seen: number; acknowledged: number; signed: number; place: string };

beforeAll(async () => {
  [admin, ops, leasing, books, tenant, autoTenant, owner] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
    signedInAs("test.books@example.com"),
    signedInAs("test.tenant@example.com"),
    signedInAs("test.autotenant@example.com"),
    signedInAs("test.owner@example.com"),
  ]);
  const server = createClient(url, secretKey, noSession);
  const r = await server.from("residents").select("unit_id").eq("user_id", autoTenant.id).single();
  if (r.error) throw r.error;
  unitT = r.data.unit_id;
}, 30_000);

const toUnitT = (over: Record<string, unknown> = {}) => ({
  p_kind: "notice",
  p_audience: "unit",
  p_property: null,
  p_unit: unitT,
  p_title: `Test run notice ${Date.now()}`,
  p_body: "Automated test. Not a real notice.",
  ...over,
});
const sentRow = async (p: Person, id: string) => ((await p.db.rpc("sent_updates")).data as Sent[]).find((s) => s.id === id)!;

describe("who can send", () => {
  test("Operations, Bookkeeper, tenants and owners can't send or see the Sent list", async () => {
    for (const p of [ops, books, tenant, owner]) {
      expect((await p.db.rpc("send_update", toUnitT())).error?.message).toMatch(/only hbi admin or leasing/i);
      expect((await p.db.rpc("sent_updates")).error?.message).toMatch(/only hbi admin or leasing/i);
      expect((await p.db.rpc("update_recipient_count", { p_audience: "everyone" })).error?.message).toMatch(/only hbi admin or leasing/i);
    }
  });

  test("bad details are refused", async () => {
    expect((await leasing.db.rpc("send_update", toUnitT({ p_title: " " }))).error?.message).toMatch(/type a title/i);
    expect((await leasing.db.rpc("send_update", toUnitT({ p_body: "" }))).error?.message).toMatch(/type the message/i);
    expect((await leasing.db.rpc("send_update", toUnitT({ p_unit: "00000000-0000-0000-0000-000000000000" }))).error?.message).toMatch(/pick the unit/i);
  });
});

describe("sending and the Sent list", () => {
  test("a notice to one unit reaches only that unit, and the counts follow along", async () => {
    expect((await leasing.db.rpc("update_recipient_count", { p_audience: "unit", p_unit: unitT })).data).toBe(1);
    const { data: sent, error } = await leasing.db.rpc("send_update", toUnitT());
    expect(error).toBeNull();
    const id = (sent as { id: string }).id;

    expect((await autoTenant.db.from("updates").select("id").eq("id", id)).data).toHaveLength(1);
    expect((await tenant.db.from("updates").select("id").eq("id", id)).data).toEqual([]);

    let row = await sentRow(leasing, id);
    expect([row.recipients, row.seen, row.acknowledged]).toEqual([1, 0, 0]);
    await autoTenant.db.rpc("mark_update_seen", { p_update: id });
    await autoTenant.db.rpc("acknowledge_notice", { p_update: id });
    row = await sentRow(admin, id);
    expect([row.recipients, row.seen, row.acknowledged]).toEqual([1, 1, 1]);
    expect(row.place).toBe("Automated test property · Unit T");
  });

  test("a form counts signatures", async () => {
    const { data } = await admin.db.rpc("send_update", toUnitT({ p_kind: "form", p_title: `Test run form ${Date.now()}` }));
    const id = (data as { id: string }).id;
    expect((await sentRow(admin, id)).signed).toBe(0);
    const s = await autoTenant.db.rpc("sign_form", { p_update: id, p_typed_name: "Auto Test Tenant (test)", p_agreed: true });
    expect(s.error).toBeNull();
    expect((await sentRow(admin, id)).signed).toBe(1);
  });

  test("sending is written to the audit log, and a sent update can't be edited", async () => {
    const { data } = await leasing.db.rpc("send_update", toUnitT());
    const id = (data as { id: string }).id;
    const log = await admin.db.from("audit_log").select("actor_id").eq("action", "update.sent").contains("details", { update_id: id });
    expect(log.data?.[0]?.actor_id).toBe(leasing.id);
    const server = createClient(url, secretKey, noSession);
    const edit = await server.from("updates").update({ title: "changed" }).eq("id", id);
    expect(edit.error?.message).toMatch(/never be edited|permission denied/i);
  });
});
