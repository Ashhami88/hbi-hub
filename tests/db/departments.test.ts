/**
 * Step 2: department membership. Only Full Access manages it; everyone sees
 * only their own memberships. Each test puts things back as it found them.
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

let admin: Person, ops: Person, leasing: Person, books: Person, tenant: Person;
const names = async (p: Person) =>
  ((await p.db.rpc("my_departments")).data as { id: string }[]).map((d) => d.id);

beforeAll(async () => {
  [admin, ops, leasing, books, tenant] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
    signedInAs("test.books@example.com"),
    signedInAs("test.tenant@example.com"),
  ]);
});

afterAll(async () => {
  await secret.from("team_members").update({ full_access: false }).eq("user_id", admin.id);
  await secret
    .from("department_members")
    .delete()
    .eq("user_id", books.id)
    .neq("department_id", "finance");
  await secret
    .from("department_members")
    .update({ active: true, revoked_at: null, level: "member", unit_id: null })
    .eq("user_id", books.id)
    .eq("department_id", "finance");
});

describe("department membership", () => {
  test("existing roles carry over; admin reaches every department", async () => {
    expect(await names(ops)).toEqual(["property_operations"]);
    expect(await names(leasing)).toEqual(["resident_services"]);
    expect(await names(books)).toEqual(["finance"]);
    expect(await names(admin)).toHaveLength(6);
  });

  test("a non-team account sees no departments", async () => {
    expect((await tenant.db.from("departments").select("id")).data).toEqual([]);
    expect(await names(tenant)).toEqual([]);
  });

  test("only Full Access can manage membership; Admin, Lead and Member cannot", async () => {
    for (const p of [admin, ops, leasing, books]) {
      expect(
        (await p.db.rpc("set_department_member", { p_user: books.id, p_department: "administration" })).error?.message,
      ).toMatch(/only full access/i);
      expect(
        (await p.db.rpc("revoke_department_member", { p_user: books.id, p_department: "finance" })).error?.message,
      ).toMatch(/only full access/i);
    }
  });

  test("a person only reads their own membership rows", async () => {
    const rows = (await ops.db.from("department_members").select("user_id")).data as { user_id: string }[];
    expect(rows.every((r) => r.user_id === ops.id)).toBe(true);
    expect((await ops.db.from("department_members").insert({ user_id: ops.id, department_id: "finance" })).error).not.toBeNull();
  });

  test("Full Access grants several departments to one account, and revoking one leaves the other", async () => {
    await secret.from("team_members").update({ full_access: true }).eq("user_id", admin.id);
    const g1 = await admin.db.rpc("set_department_member", { p_user: books.id, p_department: "people_support", p_level: "lead", p_unit: "live_support" });
    expect(g1.error).toBeNull();
    expect((await names(books)).sort()).toEqual(["finance", "people_support"]);
    expect(await books.db.rpc("has_department", { p_department: "people_support", p_min: "lead" }).then((r) => r.data)).toBe(true);
    expect(await books.db.rpc("has_department", { p_department: "property_operations" }).then((r) => r.data)).toBe(false);
    expect(
      (await admin.db.rpc("set_department_member", { p_user: books.id, p_department: "finance", p_unit: "live_support" })).error?.message,
    ).toMatch(/not part of this department/i);
    expect((await admin.db.rpc("revoke_department_member", { p_user: books.id, p_department: "people_support" })).error).toBeNull();
    expect(await names(books)).toEqual(["finance"]);
    expect(await books.db.rpc("has_department", { p_department: "people_support" }).then((r) => r.data)).toBe(false);
  });

  test("changes are written to the audit log", async () => {
    const { data } = await secret.from("audit_log").select("action").in("action", ["department.granted", "department.revoked"]).eq("actor_id", admin.id);
    expect((data ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("Property Operations opens the job rules", () => {
  test("a Property Operations member counts as job staff; others still don't", async () => {
    expect((await books.db.rpc("is_job_staff")).data).toBe(false);
    await secret
      .from("department_members")
      .upsert({ user_id: books.id, department_id: "property_operations", active: true, level: "member" }, { onConflict: "user_id,department_id" });
    expect((await books.db.rpc("is_job_staff")).data).toBe(true);
    // Ops and Admin keep what they had.
    expect((await ops.db.rpc("is_job_staff")).data).toBe(true);
    expect((await admin.db.rpc("is_job_staff")).data).toBe(true);
    // Not on the team: never.
    expect((await tenant.db.rpc("is_job_staff")).data).toBe(false);
  });
});

describe("Resident Services opens the resident, update, showing and lead rules", () => {
  test("a Resident Services member passes all four; others don't", async () => {
    const fns = ["is_resident_staff", "is_updates_staff", "is_showings_staff", "is_leads_staff"];
    for (const f of fns) expect((await books.db.rpc(f)).data).toBe(false);
    await secret
      .from("department_members")
      .upsert({ user_id: books.id, department_id: "resident_services", active: true, level: "member" }, { onConflict: "user_id,department_id" });
    for (const f of fns) expect((await books.db.rpc(f)).data).toBe(true);
    for (const f of fns) expect((await leasing.db.rpc(f)).data).toBe(true);
    for (const f of fns) expect((await tenant.db.rpc(f)).data).toBe(false);
  });
});

describe("Finance opens the money rules", () => {
  test("a Finance member counts as money staff; Operations and tenants still don't", async () => {
    expect((await ops.db.rpc("is_money_staff")).data).toBe(false);
    await secret
      .from("department_members")
      .upsert({ user_id: ops.id, department_id: "finance", active: true, level: "member" }, { onConflict: "user_id,department_id" });
    expect((await ops.db.rpc("is_money_staff")).data).toBe(true);
    expect((await books.db.rpc("is_money_staff")).data).toBe(true);
    expect((await admin.db.rpc("is_money_staff")).data).toBe(true);
    expect((await tenant.db.rpc("is_money_staff")).data).toBe(false);
    await secret.from("department_members").delete().eq("user_id", ops.id).eq("department_id", "finance");
  });
});

describe("People & Support reads applications but cannot decide them", () => {
  test("a People & Support member can read; a plain team member can't", async () => {
    const before = await leasing.db.from("applications").select("id");
    expect(before.data ?? []).toHaveLength(0);
    await secret
      .from("department_members")
      .upsert({ user_id: leasing.id, department_id: "people_support", active: true, level: "member" }, { onConflict: "user_id,department_id" });
    const { count } = await secret.from("applications").select("id", { count: "exact", head: true });
    const after = await leasing.db.from("applications").select("id");
    expect(after.data?.length ?? 0).toBe(count ?? 0);
    const decide = await leasing.db.rpc("decide_application", { p_id: "00000000-0000-0000-0000-000000000000", p_approve: true });
    expect(decide.error?.message).toMatch(/Only HBI Admins/i);
    await secret.from("department_members").delete().eq("user_id", leasing.id).eq("department_id", "people_support");
  });
});
