/**
 * Phase 5, Step A: the tenant side, run against the real (test-data-only)
 * database with the PUBLIC key, as the app does.
 *
 * Reports and forms are made by test.autotenant at "Automated test property",
 * so the sample tenant's screens stay tidy. Signatures and updates can never
 * be deleted, so test runs leave a trail there.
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

type Person = { db: SupabaseClient; id: string };
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

async function signedInAs(email: string): Promise<Person> {
  const db = createClient(url, publishableKey, noSession);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return { db, id: data.user.id };
}

async function rpc<T>(person: Person, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await person.db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

async function rpcError(person: Person, fn: string, args: Record<string, unknown> = {}) {
  const { error } = await person.db.rpc(fn, args);
  return error?.message ?? null;
}

let tenant: Person, tenant2: Person, autoTenant: Person, autoOwner: Person, owner: Person, pro: Person, ops: Person, admin: Person;
let server: SupabaseClient;
let unitT: string;
let a1NoticeId: string, b1NoticeId: string, petFormId: string;

type Report = { id: string; ticket_no: number; status: string; job_id: string | null };

beforeAll(async () => {
  [tenant, tenant2, autoTenant, autoOwner, owner, pro, ops, admin] = await Promise.all([
    signedInAs("test.tenant@example.com"),
    signedInAs("test.tenant2@example.com"),
    signedInAs("test.autotenant@example.com"),
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.team@example.com"),
  ]);
  server = createClient(url, secretKey, noSession);
  const r = await server.from("residents").select("unit_id").eq("user_id", autoTenant.id).single();
  if (r.error) throw r.error;
  unitT = r.data.unit_id;
  const ups = await server.from("updates").select("id, title");
  if (ups.error) throw ups.error;
  const byTitle = (t: string) => ups.data!.find((u) => u.title === t)!.id as string;
  a1NoticeId = byTitle("Scheduled visit: smoke detector check (sample)");
  b1NoticeId = byTitle("Water shut-off (sample, B1 only)");
  petFormId = byTitle("Pet addendum (sample)");
}, 30_000);

describe("residents: who can see a tenant's record", () => {
  test("a tenant sees only their own record", async () => {
    const { data } = await tenant.db.from("residents").select("user_id, email");
    expect(data?.map((r) => r.user_id)).toEqual([tenant.id]);
  });

  test("owners and pros see no resident records", async () => {
    for (const p of [owner, pro]) {
      const { data } = await p.db.from("residents").select("id");
      expect(data).toEqual([]);
    }
  });

  test("HBI Operations sees residents", async () => {
    const { data } = await ops.db.from("residents").select("user_id");
    expect(data?.map((r) => r.user_id)).toEqual(expect.arrayContaining([tenant.id, tenant2.id]));
  });
});

describe("updates: each tenant sees only what was sent to them", () => {
  test("tenant at A1 Unit 1 sees the all-tenant announcement, the A1 notice and their form, not B1's", async () => {
    const { data } = await tenant.db.from("updates").select("id");
    const ids = data?.map((u) => u.id) ?? [];
    expect(ids).toEqual(expect.arrayContaining([a1NoticeId, petFormId]));
    expect(ids).not.toContain(b1NoticeId);
  });

  test("tenant at B1 sees B1's notice, not A1's notice or A1's form", async () => {
    const { data } = await tenant2.db.from("updates").select("id");
    const ids = data?.map((u) => u.id) ?? [];
    expect(ids).toContain(b1NoticeId);
    expect(ids).not.toContain(a1NoticeId);
    expect(ids).not.toContain(petFormId);
  });

  test("owners and pros see no tenant updates", async () => {
    for (const p of [owner, pro]) {
      const { data } = await p.db.from("updates").select("id");
      expect(data).toEqual([]);
    }
  });

  test("a tenant cannot mark someone else's notice as seen or Got it", async () => {
    expect(await rpcError(tenant2, "mark_update_seen", { p_update: a1NoticeId })).toMatch(/not found/i);
    expect(await rpcError(tenant2, "acknowledge_notice", { p_update: a1NoticeId })).toMatch(/not found/i);
  });

  test("Got it on your own notice is recorded once", async () => {
    const ins = await server
      .from("updates")
      .insert({ kind: "notice", audience: "unit", unit_id: unitT, title: `Test run notice ${Date.now()}`, body: "Automated test notice." })
      .select("id")
      .single();
    if (ins.error) throw ins.error;
    await rpc(autoTenant, "acknowledge_notice", { p_update: ins.data.id });
    await rpc(autoTenant, "acknowledge_notice", { p_update: ins.data.id });
    const { data } = await autoTenant.db.from("update_receipts").select("acknowledged_at").eq("update_id", ins.data.id);
    expect(data?.length).toBe(1);
    expect(data?.[0].acknowledged_at).toBeTruthy();
  });

  test("nobody signed in can write updates directly", async () => {
    const { error } = await admin.db.from("updates").insert({ kind: "announcement", title: "x", body: "x", audience: "everyone" });
    expect(error).not.toBeNull();
  });
});

describe("forms and e-signature", () => {
  let formId: string;

  beforeAll(async () => {
    const ins = await server
      .from("updates")
      .insert({ kind: "form", audience: "unit", unit_id: unitT, title: `Test run form ${Date.now()}`, body: "Automated test form text." })
      .select("id")
      .single();
    if (ins.error) throw ins.error;
    formId = ins.data.id;
  });

  test("must check the box and type the exact full name", async () => {
    expect(await rpcError(autoTenant, "sign_form", { p_update: formId, p_typed_name: "Auto Test Tenant (test)", p_agreed: false })).toMatch(/check the box/i);
    expect(await rpcError(autoTenant, "sign_form", { p_update: formId, p_typed_name: "Someone Else", p_agreed: true })).toMatch(/full name/i);
  });

  test("another tenant cannot sign it", async () => {
    expect(await rpcError(tenant2, "sign_form", { p_update: formId, p_typed_name: "Tara Tenant Two (test)", p_agreed: true })).toMatch(/not found/i);
  });

  test("signing keeps a copy of the text, once, and it can never be changed", async () => {
    const sig = await rpc<{ id: string; form_body: string; typed_name: string }>(autoTenant, "sign_form", {
      p_update: formId,
      p_typed_name: "  auto test tenant (TEST) ",
      p_agreed: true,
    });
    expect(sig.form_body).toBe("Automated test form text.");
    expect(await rpcError(autoTenant, "sign_form", { p_update: formId, p_typed_name: "Auto Test Tenant (test)", p_agreed: true })).toMatch(/already signed/i);

    const edit = await server.from("signatures").update({ typed_name: "changed" }).eq("id", sig.id);
    expect(edit.error?.message).toMatch(/never be edited|permission denied/i);
    const del = await server.from("signatures").delete().eq("id", sig.id);
    expect(del.error?.message).toMatch(/never be edited|permission denied/i);

    const { data: log } = await admin.db.from("audit_log").select("action, details").eq("action", "form.signed").eq("details->>signature_id", sig.id);
    expect(log?.length).toBe(1);
  });

  test("a notice cannot be signed like a form", async () => {
    expect(await rpcError(tenant, "sign_form", { p_update: a1NoticeId, p_typed_name: "Terry Tenant (test)", p_agreed: true })).toMatch(/not found/i);
  });
});

describe("tenant reports: Send to HBI, then the team decides", () => {
  let report: Report;

  beforeAll(async () => {
    report = await rpc<Report>(autoTenant, "report_tenant_problem", { p_issue: "leak", p_details: "Test run: drip under the kitchen sink" });
  });

  test("the report starts with HBI and gets a ticket number", () => {
    expect(report.status).toBe("with_hbi");
    expect(report.ticket_no).toBeGreaterThan(1000);
  });

  test("only the sender and HBI job staff see it before it is sent on", async () => {
    for (const p of [tenant2, autoOwner, owner, pro]) {
      const { data } = await p.db.from("tenant_reports").select("id").eq("id", report.id);
      expect(data).toEqual([]);
    }
    for (const p of [autoTenant, ops]) {
      const { data } = await p.db.from("tenant_reports").select("id").eq("id", report.id);
      expect(data?.length).toBe(1);
    }
  });

  test("the photo goes with the report; another tenant cannot add one", async () => {
    const path = `reports/${report.id}/test.png`;
    const png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" });
    const other = await tenant2.db.storage.from("report-photos").upload(path, png, { contentType: "image/png" });
    expect(other.error).not.toBeNull();
    const own = await autoTenant.db.storage.from("report-photos").upload(path, png, { contentType: "image/png" });
    expect(own.error).toBeNull();
    const saved = await rpc<Report & { photo_path: string }>(autoTenant, "add_tenant_report_photo", { p_report: report.id, p_path: path });
    expect(saved.photo_path).toBe(path);
    const view = await tenant2.db.storage.from("report-photos").createSignedUrl(path, 60);
    expect(view.error).not.toBeNull();
  });

  test("tenants and owners cannot send a report on; closing needs a note", async () => {
    for (const p of [autoTenant, autoOwner]) {
      expect(await rpcError(p, "send_report_to_owner", { p_report: report.id, p_tier: "standard" })).toMatch(/only hbi/i);
    }
    expect(await rpcError(ops, "close_tenant_report", { p_report: report.id, p_note: " " })).toMatch(/say why/i);
  });

  test("Operations sends it to the owner: a repair job waiting for the owner to pay", async () => {
    const job = await rpc<{ id: string; status: string; owner_id: string; tenant_note: string; tenant_report_id: string }>(
      ops,
      "send_report_to_owner",
      { p_report: report.id, p_tier: "standard", p_owner_note: "Tenant reports a drip." },
    );
    expect(job.status).toBe("awaiting_payment"); // over the $75 limit
    expect(job.owner_id).toBe(autoOwner.id);
    expect(job.tenant_note).toBe("Test run: drip under the kitchen sink");
    expect(job.tenant_report_id).toBe(report.id);
    report.job_id = job.id;

    expect(await rpcError(ops, "send_report_to_owner", { p_report: report.id, p_tier: "standard" })).toMatch(/already handled/i);

    const ownerView = await autoOwner.db.from("tenant_reports").select("status").eq("id", report.id).single();
    expect(ownerView.data?.status).toBe("sent_to_owner");
    const otherOwner = await owner.db.from("tenant_reports").select("id").eq("id", report.id);
    expect(otherOwner.data).toEqual([]);
  });

  test("the tenant follows the job without money, and cannot read the job record itself", async () => {
    const rows = await rpc<Record<string, unknown>[]>(autoTenant, "tenant_jobs");
    const mine = rows.find((r) => r.job_id === report.job_id)!;
    expect(mine.status).toBe("awaiting_payment");
    expect(mine.ticket_no).toBe(report.ticket_no);
    expect(mine.pro_name).toBeNull();
    for (const key of Object.keys(mine)) expect(key).not.toMatch(/cents|fee|lockbox|owner/);

    const direct = await autoTenant.db.from("jobs").select("id").eq("id", report.job_id!);
    expect(direct.data).toEqual([]);

    const others = await rpc<{ job_id: string }[]>(tenant2, "tenant_jobs");
    expect(others.map((r) => r.job_id)).not.toContain(report.job_id);
  });

  test("a closed report keeps the team's note for the tenant", async () => {
    const r2 = await rpc<Report>(autoTenant, "report_tenant_problem", { p_issue: "other", p_details: "Test run: question, not a repair" });
    const closed = await rpc<Report & { hbi_note: string }>(ops, "close_tenant_report", { p_report: r2.id, p_note: "Answered by phone (test)." });
    expect(closed.status).toBe("closed");
    const seen = await autoTenant.db.from("tenant_reports").select("hbi_note").eq("id", r2.id).single();
    expect(seen.data?.hbi_note).toBe("Answered by phone (test).");
  });

  test("someone who is not a tenant cannot report", async () => {
    expect(await rpcError(owner, "report_tenant_problem", { p_issue: "leak" })).toMatch(/only a signed-up tenant/i);
  });
});

describe("feedback and startup checklist", () => {
  test("stars must be 1 to 5", async () => {
    expect(await rpcError(autoTenant, "give_feedback", { p_rating: 6 })).toMatch(/1 to 5/);
    const f = await rpc<{ rating: number }>(autoTenant, "give_feedback", { p_rating: 5, p_comment: "Test run" });
    expect(f.rating).toBe(5);
  });

  test("the checklist is done once all three steps are", async () => {
    await rpc(autoTenant, "tenant_checklist_step", { p_step: "details" });
    await rpc(autoTenant, "tenant_checklist_step", { p_step: "notices_email_on" });
    const done = await rpc<{ setup_done_at: string | null; notices_email: boolean }>(autoTenant, "tenant_checklist_step", { p_step: "emergency" });
    expect(done.notices_email).toBe(true);
    expect(done.setup_done_at).toBeTruthy();
    // Back to "not done" so the next run checks it again (fake data only).
    await server
      .from("residents")
      .update({ details_confirmed_at: null, notices_set_at: null, emergency_seen_at: null, setup_done_at: null, notices_email: false })
      .eq("user_id", autoTenant.id);
  });
});

describe("my_home: the tenant's own home only", () => {
  test("a tenant gets their own unit and rent, nobody else's", async () => {
    const mine = await rpc<{ unit_label: string; property_name: string; monthly_rent_cents: number }[]>(tenant, "my_home");
    expect(mine).toHaveLength(1);
    expect(mine[0].property_name).toBe("Sample Property A1");
    expect(mine[0].unit_label).toBe("Unit 1");
    const theirs = await rpc<{ property_name: string }[]>(tenant2, "my_home");
    expect(theirs[0].property_name).toBe("Sample Property B1");
  });

  test("owners, pros and the team get nothing from it", async () => {
    for (const p of [owner, pro, admin]) expect(await rpc<unknown[]>(p, "my_home")).toEqual([]);
  });

  test("a tenant still cannot read the units or properties tables", async () => {
    expect((await tenant.db.from("units").select("id")).data).toEqual([]);
    expect((await tenant.db.from("properties").select("id")).data).toEqual([]);
    expect((await tenant.db.from("unit_access").select("lockbox_code")).data).toEqual([]);
  });
});

describe("seen receipts", () => {
  test("opening an update records it once for that tenant only", async () => {
    const ins = await server
      .from("updates")
      .insert({ kind: "announcement", audience: "unit", unit_id: unitT, title: `Test run announcement ${Date.now()}`, body: "Automated test." })
      .select("id")
      .single();
    if (ins.error) throw ins.error;
    await rpc(autoTenant, "mark_update_seen", { p_update: ins.data.id });
    await rpc(autoTenant, "mark_update_seen", { p_update: ins.data.id });
    const all = await server.from("update_receipts").select("user_id").eq("update_id", ins.data.id);
    expect(all.data?.map((r) => r.user_id)).toEqual([autoTenant.id]);
    expect(await rpcError(tenant, "mark_update_seen", { p_update: ins.data.id })).toMatch(/not found/i);
  });
});

describe("adding a resident (Step D)", () => {
  const args = (over: Record<string, unknown> = {}) => ({
    p_unit: unitT,
    p_full_name: "Rita Resident (test run)",
    p_email: `test.run.${Date.now()}@example.com`,
    p_rent_cents: 90000,
    p_due_day: 3,
    ...over,
  });

  test("tenants, owners and pros cannot add residents", async () => {
    for (const p of [tenant, owner, pro]) {
      expect(await rpcError(p, "add_resident", args())).toMatch(/only hbi admin, operations or leasing/i);
    }
  });

  test("bad details are refused with plain messages", async () => {
    expect(await rpcError(ops, "add_resident", args({ p_full_name: " " }))).toMatch(/full name/i);
    expect(await rpcError(ops, "add_resident", args({ p_email: "not-an-email" }))).toMatch(/real email/i);
    expect(await rpcError(ops, "add_resident", args({ p_rent_cents: 0 }))).toMatch(/monthly rent/i);
    expect(await rpcError(ops, "add_resident", args({ p_due_day: 31 }))).toMatch(/1 to 28/i);
    expect(await rpcError(ops, "add_resident", args({ p_email: "test.tenant@example.com" }))).toMatch(/already belongs/i);
  });

  test("Operations can add one; it is logged; the tenant side can't see it", async () => {
    const r = await rpc<{ id: string; user_id: string | null }>(ops, "add_resident", args());
    try {
      expect(r.user_id).toBeNull(); // the account is linked once the invite is made
      const log = await server.from("audit_log").select("actor_id").eq("action", "resident.added").contains("details", { resident_id: r.id });
      expect(log.data?.[0]?.actor_id).toBe(ops.id);
      const seen = await autoTenant.db.from("residents").select("id").eq("id", r.id);
      expect(seen.data).toEqual([]);
    } finally {
      await server.from("residents").delete().eq("id", r.id);
    }
  });

  test("tenant_signed_up does nothing for someone who isn't a resident", async () => {
    await expect(rpc(pro, "tenant_signed_up")).resolves.toBeNull();
  });
});
