/**
 * Phase 6, Step A: each HBI team role sees only what spec 2.2 says, checked
 * in the database itself with the PUBLIC key, as the app does.
 *
 *   Admin       everything
 *   Operations  jobs, disputes, residents; NOT payouts, HBI fees, team
 *   Leasing     residents, invites, notices; NOT money, NOT jobs or disputes
 *   Bookkeeper  money; NOT resident details, NOT jobs or disputes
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
  if (error)
    throw new Error(
      `Could not sign in as ${email}: ${error.message}. Run npm run seed.`,
    );
  return { db, id: data.user.id };
}

let admin: Person, ops: Person, leasing: Person, books: Person;
type Role = "admin" | "ops" | "leasing" | "books";
const who = () => ({ admin, ops, leasing, books });

beforeAll(async () => {
  [admin, ops, leasing, books] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.leasing@example.com"),
    signedInAs("test.books@example.com"),
  ]);
}, 30_000);

async function rows(p: Person, table: string) {
  const { data, error } = await p.db.from(table).select("*").limit(5);
  // "permission denied" and "no rows" both mean the person can't read it.
  return error ? 0 : (data?.length ?? 0);
}

/** For each table: which roles may read it. The sample data has rows in each. */
const readers: Record<string, Role[]> = {
  jobs: ["admin"], // Operations reads jobs only through team_jobs(), without fees
  ledger_entries: ["admin", "books"],
  audit_log: ["admin"],
  feedback: ["admin"],
  residents: ["admin", "ops", "leasing"],
  updates: ["admin", "ops", "leasing"],
  update_receipts: ["admin", "ops", "leasing"],
  signatures: ["admin", "ops", "leasing"],
  tenant_reports: ["admin", "ops"],
  unit_access: ["admin", "ops"],
  pro_profiles: ["admin", "ops"],
  problem_reports: ["admin", "ops"],
  owner_profiles: ["admin", "ops", "books"],
};

describe("what each team role can read", () => {
  for (const [table, allowed] of Object.entries(readers)) {
    test(`${table}: only ${allowed.join(", ")}`, async () => {
      for (const [role, p] of Object.entries(who()) as [Role, Person][]) {
        const n = await rows(p, table);
        if (allowed.includes(role))
          expect(n, `${role} should read ${table}`).toBeGreaterThan(0);
        else expect(n, `${role} must not read ${table}`).toBe(0);
      }
    });
  }

  test("invites: Admin sees all kinds; Operations and Leasing only tenant invites; Bookkeeper none", async () => {
    const kinds = async (p: Person) =>
      new Set(
        ((await p.db.from("invites").select("role")).data ?? []).map(
          (r) => r.role,
        ),
      );
    expect((await kinds(admin)).size).toBeGreaterThan(0);
    for (const p of [ops, leasing])
      for (const k of await kinds(p)) expect(k).toBe("tenant");
    expect((await kinds(books)).size).toBe(0);
  });
});

describe("jobs list for the team", () => {
  type J = {
    fee_cents: number | null;
    pro_amount_cents: number | null;
    total_cents: number;
    status: string;
  };
  test("Admin gets fees and the pro's share", async () => {
    const { data, error } = await admin.db.rpc("team_jobs");
    expect(error).toBeNull();
    const jobs = data as J[];
    expect(jobs.length).toBeGreaterThan(0);
    expect(
      jobs.every((j) => j.fee_cents !== null && j.pro_amount_cents !== null),
    ).toBe(true);
  });

  test("Operations gets the jobs and what the owner pays, never HBI's fee", async () => {
    const { data, error } = await ops.db.rpc("team_jobs");
    expect(error).toBeNull();
    const jobs = data as J[];
    expect(jobs.length).toBeGreaterThan(0);
    // A quote job has no price until the owner picks a quote.
    expect(
      jobs.every(
        (j) =>
          j.fee_cents === null &&
          j.pro_amount_cents === null &&
          (j.total_cents > 0 || ["quoting", "cancelled"].includes(j.status)),
      ),
    ).toBe(true);
  });

  test("Leasing and Bookkeeper can't list jobs", async () => {
    for (const p of [leasing, books]) {
      expect((await p.db.rpc("team_jobs")).error?.message).toMatch(
        /admin and operations/i,
      );
    }
  });
});

describe("what each team role can do", () => {
  const fake = "00000000-0000-0000-0000-000000000000";
  const err = async (p: Person, fn: string, args: Record<string, unknown>) =>
    (await p.db.rpc(fn, args)).error?.message ?? "";

  test("Leasing and Bookkeeper can't settle disputes, hold payments, remind or cancel", async () => {
    // A real job at "Automated test property", so "not found" can't hide a missing role check.
    const jobs = (await admin.db.rpc("team_jobs")).data as {
      id: string;
      property_name: string;
      status: string;
    }[];
    const real =
      jobs.find(
        (j) =>
          j.property_name === "Automated test property" &&
          j.status === "awaiting_payment",
      ) ?? jobs[0];
    for (const p of [leasing, books]) {
      for (const [fn, args] of [
        [
          "settle_dispute",
          { p_job: real.id, p_decision: "pay_pro", p_reason: "test" },
        ],
        ["hold_payment", { p_job: real.id, p_reason: "test" }],
        ["remind_owner", { p_job: real.id }],
        ["cancel_job", { p_job: real.id, p_reason: "test" }],
        [
          "send_report_to_owner",
          { p_report: fake, p_tier: "standard", p_owner_note: "" },
        ],
        ["close_tenant_report", { p_report: fake, p_note: "test" }],
      ] as const) {
        expect(await err(p, fn, args), `${fn}`).toMatch(
          /admin|operations|staff|only|owner|cannot/i,
        );
      }
    }
  });

  test("Bookkeeper can't add residents; Leasing can get past the role check", async () => {
    const args = {
      p_unit: fake,
      p_full_name: "Role Check (test)",
      p_email: "role.check@example.com",
      p_rent_cents: 1,
      p_due_day: 1,
    };
    expect(await err(books, "add_resident", args)).toMatch(
      /only hbi admin, operations or leasing/i,
    );
    expect(await err(leasing, "add_resident", args)).toMatch(/pick the unit/i); // refused only for the fake unit
  });

  test("each person's role reads back correctly", async () => {
    const roles = await Promise.all(
      [admin, ops, leasing, books].map(
        async (p) => (await p.db.rpc("my_team_role")).data,
      ),
    );
    expect(roles).toEqual(["admin", "operations", "leasing", "bookkeeper"]);
  });
});

describe("Team tab (Step C)", () => {
  test("only Admins can see the team list", async () => {
    for (const p of [ops, leasing, books]) {
      expect((await p.db.rpc("team_list")).error?.message).toMatch(
        /only hbi admins/i,
      );
    }
  });

  test("the list shows each test team member with the right role and status", async () => {
    const { data, error } = await admin.db.rpc("team_list");
    expect(error).toBeNull();
    const byEmail = new Map(
      (data as { email: string; team_role: string; status: string }[]).map(
        (m) => [m.email, m],
      ),
    );
    expect(byEmail.get("test.team@example.com")?.team_role).toBe("admin");
    expect(byEmail.get("test.ops@example.com")?.team_role).toBe("operations");
    expect(byEmail.get("test.leasing@example.com")?.team_role).toBe("leasing");
    expect(byEmail.get("test.books@example.com")?.team_role).toBe("bookkeeper");
    expect(byEmail.get("test.books@example.com")?.status).toBe("Active"); // signed in during these tests
    // Nobody outside the team shows up.
    expect(byEmail.has("test.tenant@example.com")).toBe(false);
    expect(byEmail.has("test.owner@example.com")).toBe(false);
  });

  test("nobody signed in can add themselves or others to the team directly", async () => {
    for (const p of [ops, leasing, books]) {
      const r = await p.db
        .from("team_members")
        .upsert({ user_id: p.id, team_role: "admin" });
      expect(r.error).not.toBeNull();
      expect((await p.db.rpc("my_team_role")).data).not.toBe("admin");
    }
  });
});

describe("Money tab (Step D)", () => {
  test("only Admin and the Bookkeeper can see the money log and rent by building", async () => {
    for (const p of [ops, leasing]) {
      expect((await p.db.rpc("money_log")).error?.message).toMatch(
        /only hbi admin or the bookkeeper/i,
      );
      expect((await p.db.rpc("rent_roll")).error?.message).toMatch(
        /only hbi admin or the bookkeeper/i,
      );
    }
    for (const p of [admin, books]) {
      const log = await p.db.rpc("money_log", { p_limit: 5 });
      expect(log.error).toBeNull();
      expect((log.data as unknown[]).length).toBeLessThanOrEqual(5);
      expect((await p.db.rpc("rent_roll")).error).toBeNull();
    }
  });

  test("rent by building has no resident names or emails", async () => {
    const { data } = await books.db.rpc("rent_roll");
    const keys = Object.keys((data as object[])[0] ?? {});
    expect(keys.sort()).toEqual([
      "expected_rent_cents",
      "occupied",
      "owner_name",
      "property_id",
      "property_name",
      "units",
    ]);
  });

  test("the Bookkeeper still can't read resident details", async () => {
    expect((await books.db.from("residents").select("id")).data).toEqual([]);
  });
});

describe("Today numbers and team activity (Step E)", () => {
  test("only Admin and Operations get them", async () => {
    for (const p of [leasing, books]) {
      expect((await p.db.rpc("today_numbers")).error?.message).toMatch(
        /only hbi admin or operations/i,
      );
      expect((await p.db.rpc("team_activity")).error?.message).toMatch(
        /only hbi admin or operations/i,
      );
    }
    for (const p of [admin, ops]) {
      expect((await p.db.rpc("today_numbers")).error).toBeNull();
      expect(
        (await p.db.rpc("team_activity", { p_hours: 168 })).error,
      ).toBeNull();
    }
  });

  test("team activity has no money amounts and leaves out test runs", async () => {
    // Make a fresh team action: Leasing sends a test update.
    await leasing.db.rpc("send_update", {
      p_kind: "announcement",
      p_audience: "property",
      p_unit: null,
      p_title: `Test run ${Date.now()}`,
      p_body: "Automated test.",
      p_property: (
        await admin.db
          .from("properties")
          .select("id")
          .eq("name", "Automated test property")
          .single()
      ).data!.id,
    });
    const server = createClient(url, secretKey, noSession);
    const sent = await server
      .from("audit_log")
      .select("id")
      .eq("action", "update.sent")
      .eq("actor_id", leasing.id)
      .order("at", { ascending: false })
      .limit(1)
      .single();
    const { data } = await ops.db.rpc("team_activity", { p_hours: 168 });
    const rows = data as Record<string, unknown>[];
    // Test runs at the automated test property never show on Today.
    expect(rows.some((r) => r.id === sent.data!.id)).toBe(false);
    expect(rows.every((r) => r.place !== "Automated test property")).toBe(true);
    for (const r of rows)
      expect(Object.keys(r).sort()).toEqual([
        "action",
        "actor_name",
        "created_at",
        "id",
        "job_id",
        "job_title",
        "place",
      ]);
  });
});
