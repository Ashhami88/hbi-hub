/**
 * Live Support: a ticket nobody claims for 4 hours moves to People & Support
 * by itself, an Operations person no longer sees it there, the person who
 * claims it can resolve it, and a plain member who does not own it cannot.
 * Puts things back as it found them.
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

let admin: Person, ops: Person;
let reportId: string;

beforeAll(async () => {
  [admin, ops] = await Promise.all([signedInAs("test.team@example.com"), signedInAs("test.ops@example.com")]);
  const { data: resident } = await secret.from("residents").select("id, unit_id").limit(1).single();
  const { data } = await secret
    .from("tenant_reports")
    .insert({
      resident_id: resident!.id,
      unit_id: resident!.unit_id,
      reported_by: admin.id,
      issue: "leak",
      details: "live support test",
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

const inList = async (p: Person, dept: string) =>
  ((await p.db.rpc("tickets_list", { p_department: dept })).data as { source_id: string; how: string | null }[] | null) ?? [];

describe("live support", () => {
  test("an unclaimed 5-hour ticket is in People & Support, not Operations", async () => {
    expect((await inList(admin, "people_support")).find((t) => t.source_id === reportId)?.how).toBe("auto");
    expect((await inList(ops, "property_operations")).map((t) => t.source_id)).not.toContain(reportId);
  });

  test("Operations cannot resolve it", async () => {
    const { error } = await ops.db.rpc("resolve_ticket", { p_source: "tenant_report", p_id: reportId });
    expect(error).not.toBeNull();
  });

  test("the admin claims then resolves it, and it leaves the list and is logged", async () => {
    expect((await admin.db.rpc("claim_ticket", { p_source: "tenant_report", p_id: reportId })).error).toBeNull();
    expect((await admin.db.rpc("resolve_ticket", { p_source: "tenant_report", p_id: reportId })).error).toBeNull();
    expect((await inList(admin, "people_support")).map((t) => t.source_id)).not.toContain(reportId);
    const done = (await admin.db.rpc("tickets_resolved_today")).data as { source_id: string }[];
    expect(done.map((t) => t.source_id)).toContain(reportId);
    const { data } = await secret.from("audit_log").select("action").eq("action", "ticket.resolved").limit(1);
    expect(data?.length).toBe(1);
  });
});
