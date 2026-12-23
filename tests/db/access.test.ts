/**
 * Proves the database itself keeps people's data apart (CLAUDE.md:
 * "An owner can never read another owner's data. Test this.").
 * Each test signs in as a fake test user with the PUBLIC key, exactly as the
 * app does, so only the database rules stand between them and the data.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const password = process.env.TEST_USER_PASSWORD!;

function freshClient() {
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signedInAs(email: string): Promise<{ db: SupabaseClient; id: string }> {
  const db = freshClient();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return { db, id: data.user.id };
}

let ownerA: { db: SupabaseClient; id: string };
let ownerB: { db: SupabaseClient; id: string };
let tenant: { db: SupabaseClient; id: string };
let pro: { db: SupabaseClient; id: string };
let admin: { db: SupabaseClient; id: string };

beforeAll(async () => {
  if (!url || !publishableKey || !password) {
    throw new Error("Fill in .env.local and .env.test.local first (see .env.example).");
  }
  [ownerA, ownerB, tenant, pro, admin] = await Promise.all([
    signedInAs("test.owner@example.com"),
    signedInAs("test.owner2@example.com"),
    signedInAs("test.tenant@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.team@example.com"),
  ]);
});

describe("owners only see their own properties", () => {
  test("owner A sees A's property and not B's", async () => {
    const { data, error } = await ownerA.db.from("properties").select("name, owner_id");
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((p) => p.owner_id === ownerA.id)).toBe(true);
    expect(data!.map((p) => p.name)).not.toContain("Sample Property B1");
  });

  test("owner A gets nothing when asking for owner B's rows directly", async () => {
    const { data } = await ownerA.db.from("properties").select("id").eq("owner_id", ownerB.id);
    expect(data).toEqual([]);
  });

  test("owner B sees B's property and not A's", async () => {
    const { data } = await ownerB.db.from("properties").select("name, owner_id");
    expect(data!.every((p) => p.owner_id === ownerB.id)).toBe(true);
    expect(data!.map((p) => p.name)).not.toContain("Sample Property A1");
  });

  test("tenants and pros see no properties", async () => {
    expect((await tenant.db.from("properties").select("id")).data).toEqual([]);
    expect((await pro.db.from("properties").select("id")).data).toEqual([]);
  });
});

describe("people only see their own account details", () => {
  test("owner A sees only their own profile and roles", async () => {
    const profiles = await ownerA.db.from("profiles").select("id");
    expect(profiles.data!.map((p) => p.id)).toEqual([ownerA.id]);
    const roles = await ownerA.db.from("user_roles").select("user_id, role");
    expect(roles.data).toEqual([{ user_id: ownerA.id, role: "owner" }]);
  });

  test("non-admins can't see the team list or invites", async () => {
    expect((await ownerA.db.from("team_members").select("user_id")).data).toEqual([]);
    expect((await tenant.db.from("invites").select("id")).data).toEqual([]);
  });

  test("an HBI Admin sees every property", async () => {
    const { data } = await admin.db.from("properties").select("name");
    const names = data!.map((p) => p.name);
    expect(names).toContain("Sample Property A1");
    expect(names).toContain("Sample Property B1");
  });
});

describe("nobody can give themselves more access", () => {
  test("an owner can't make themselves HBI team", async () => {
    const r = await ownerA.db.from("user_roles").insert({ user_id: ownerA.id, role: "team" });
    expect(r.error).not.toBeNull();
    const t = await ownerA.db.from("team_members").insert({ user_id: ownerA.id, team_role: "admin" });
    expect(t.error).not.toBeNull();
  });

  test("an owner can't take over another owner's property", async () => {
    const r = await ownerA.db.from("properties").insert({ owner_id: ownerB.id, name: "Hijack" });
    expect(r.error).not.toBeNull();
  });

  test("a person can't rename someone else", async () => {
    await ownerA.db.from("profiles").update({ full_name: "Changed" }).eq("id", ownerB.id);
    const { data } = await ownerB.db.from("profiles").select("full_name").eq("id", ownerB.id).single();
    expect(data!.full_name).not.toBe("Changed");
  });
});

describe("signed-out visitors get nothing", () => {
  test("no table answers without a sign-in", async () => {
    const anon = freshClient();
    for (const table of ["profiles", "user_roles", "team_members", "invites", "properties"]) {
      const { data, error } = await anon.from(table).select("*");
      // Either refused outright or an empty answer; never rows.
      expect(error !== null || (data ?? []).length === 0, table).toBe(true);
    }
  });
});
