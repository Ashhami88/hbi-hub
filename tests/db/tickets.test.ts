/**
 * Tickets Center, piece 1: department-limited list, first-claim-wins, only
 * Leads/Admin route, every action logged. Puts things back as it found them.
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
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return { db, id: data.user.id };
}

let admin: Person, ops: Person, books: Person, tenant: Person;
let reportId: string;

beforeAll(async () => {
  [admin, ops, books, tenant] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.books@example.com"),
    signedInAs("test.tenant@example.com"),
  ]);
  const { data: resident } = await secret.from("residents").select("id, unit_id").limit(1).single();
  const { data } = await secret
    .from("tenant_reports")
    .insert({
      resident_id: resident!.id,
      unit_id: resident!.unit_id,
      reported_by: admin.id,
      issue: "leak",
      details: "ticket test",
      created_at: new Date(Date.now() - 5 * 3600_000).toISOString(),
    })
    .select("id")
    .single();
  reportId = data!.id;
});

afterAll(async () => {
  await secret.from("ticket_handling").delete().eq("source_id", reportId);
  await secret.from("tenant_reports").delete().eq("id", reportId);
});

const ids = async (p: Person) =>
  ((await p.db.rpc("tickets_list")).data as { source_id: string }[] | null)?.map((t) => t.source_id) ?? [];

describe("tickets", () => {
  test("people see only their departments' tickets", async () => {
    expect(await ids(ops)).toContain(reportId);
    expect(await ids(admin)).toContain(reportId);
    expect(await ids(books)).not.toContain(reportId);
    expect((await tenant.db.rpc("tickets_list")).data ?? []).toHaveLength(0);
  });

  test("an old ticket shows ESCALATING (over 4 hours)", async () => {
    const t = ((await ops.db.rpc("tickets_list")).data as { source_id: string; flag: string }[]).find((x) => x.source_id === reportId);
    expect(t?.flag).toBe("escalating");
  });

  test("only the department can claim, and the first claim wins", async () => {
    expect((await books.db.rpc("claim_ticket", { p_source: "tenant_report", p_id: reportId })).error).not.toBeNull();
    expect((await ops.db.rpc("claim_ticket", { p_source: "tenant_report", p_id: reportId })).error).toBeNull();
    expect((await admin.db.rpc("claim_ticket", { p_source: "tenant_report", p_id: reportId })).error?.message).toMatch(/already has/i);
  });

  test("a plain member can't route; Admin can, and then Finance sees it", async () => {
    expect((await ops.db.rpc("route_ticket", { p_source: "tenant_report", p_id: reportId, p_department: "finance" })).error).not.toBeNull();
    expect((await admin.db.rpc("route_ticket", { p_source: "tenant_report", p_id: reportId, p_department: "finance" })).error).toBeNull();
    expect(await ids(books)).toContain(reportId);
    expect(await ids(ops)).not.toContain(reportId);
  });

  test("claims and routes are written to the audit log", async () => {
    const { data } = await secret.from("audit_log").select("action").like("action", "ticket.%").contains("details", { ticket_id: reportId });
    const actions = (data ?? []).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["ticket.claimed", "ticket.routed"]));
  });

  test("direct writes to the handling table are refused", async () => {
    const r = await admin.db.from("ticket_handling").insert({ source: "tenant_report", source_id: reportId, department_id: "finance" });
    expect(r.error).not.toBeNull();
  });
});
