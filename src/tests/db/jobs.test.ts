/**
 * Phase 2, Step A: the repair loop with fake money, run against the real
 * (test-data-only) database. Each person signs in with the PUBLIC key, as the
 * app does, so only the database rules and job actions stand in the way.
 *
 * Jobs are made by a separate fake owner (test.autoowner) on "Automated test
 * property", so the sample owners' screens stay tidy.
 * Ledger and audit rows can never be deleted, so test runs leave a trail there.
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

let owner: Person, owner2: Person, pro: Person, pro2: Person, admin: Person, ops: Person, tenant: Person;
let server: SupabaseClient; // the secret key, as the server and the timer use it
let propertyId: string;
let unitId: string;

type Job = { id: string; status: string; total_cents: number; pro_amount_cents: number; fee_cents: number };

async function rpc<T>(person: Person, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await person.db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

async function rpcError(person: Person, fn: string, args: Record<string, unknown> = {}) {
  const { error } = await person.db.rpc(fn, args);
  return error?.message ?? null;
}

function requestArgs(extra: Record<string, unknown> = {}) {
  return {
    p_property: propertyId,
    p_unit: unitId,
    p_issue: "leak",
    p_tier: "standard",
    p_route: "name_price",
    p_named_price_cents: 20000, // over the $75 auto-approve limit
    p_title: "Test run: leaking faucet",
    ...extra,
  };
}

/** A job that has been paid, accepted, checked in, photographed and closed. */
async function jobInReview(): Promise<Job> {
  const job = await rpc<Job>(owner, "request_repair", requestArgs());
  await rpc(owner, "pay_job", { p_job: job.id });
  await rpc(pro, "accept_offer", { p_job: job.id });
  await rpc(pro, "check_in", { p_job: job.id });
  await rpc(pro, "add_job_photo", { p_job: job.id, p_kind: "before", p_path: `jobs/${job.id}/before.jpg` });
  await rpc(pro, "add_job_photo", { p_job: job.id, p_kind: "after", p_path: `jobs/${job.id}/after.jpg` });
  return rpc<Job>(pro, "close_job", { p_job: job.id });
}

async function ledger(jobId: string) {
  const { data, error } = await server.from("ledger_entries").select("kind, amount_cents").eq("job_id", jobId).order("id");
  if (error) throw error;
  return data as { kind: string; amount_cents: number }[];
}

/** Money held must equal money paid out (pro + HBI fee + refunds) once a job is finished. */
async function expectLedgerBalanced(jobId: string) {
  const rows = await ledger(jobId);
  const held = rows.filter((r) => r.kind === "hold").reduce((s, r) => s + r.amount_cents, 0);
  const out = rows.filter((r) => r.kind !== "hold").reduce((s, r) => s + r.amount_cents, 0);
  expect(out).toBe(held);
  return rows;
}

beforeAll(async () => {
  if (!url || !publishableKey || !secretKey || !password) {
    throw new Error("Fill in .env.local and .env.test.local first (see .env.example).");
  }
  [owner, owner2, pro, pro2, admin, ops, tenant] = await Promise.all([
    signedInAs("test.autoowner@example.com"),
    signedInAs("test.owner2@example.com"),
    signedInAs("test.pro@example.com"),
    signedInAs("test.pro2@example.com"),
    signedInAs("test.team@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.tenant@example.com"),
  ]);
  server = createClient(url, secretKey, noSession);
  const prop = await server
    .from("properties")
    .select("id, units(id)")
    .eq("owner_id", owner.id)
    .eq("name", "Automated test property")
    .single();
  if (prop.error) throw new Error("Run npm run seed first: the automated test property is missing.");
  propertyId = prop.data.id;
  unitId = (prop.data.units as { id: string }[])[0].id;
  // Known starting settings for every run.
  await server.from("app_settings").update({ repair_fee_percent: 10, trip_fee_cents: 0, review_window_minutes: 2880 }).eq("id", 1);
  await rpc(owner, "set_auto_approve_limit", { p_cents: 7500 });
});

describe("the whole loop: request, pay, accept, check in, photos, close, approve", () => {
  test("runs end to end and the ledger adds up", async () => {
    // 1. Owner requests: $200 for the pro plus the 10% test fee shown separately.
    const job = await rpc<Job>(owner, "request_repair", requestArgs({ p_owner_note: "Test note: shutoff is under the sink" }));
    expect(job.status).toBe("awaiting_payment");
    expect(job.pro_amount_cents).toBe(20000);
    expect(job.fee_cents).toBe(2000);
    expect(job.total_cents).toBe(22000);

    // Unpaid jobs are not offered to pros.
    let offers = await rpc<Record<string, unknown>[]>(pro, "list_open_offers");
    expect(offers.map((o) => o.job_id)).not.toContain(job.id);

    // 2. Owner pays (fake): money is held and the job opens to pros.
    expect((await rpc<Job>(owner, "pay_job", { p_job: job.id })).status).toBe("open");

    // 3. The offer shows the area, never the address.
    offers = await rpc<Record<string, unknown>[]>(pro, "list_open_offers");
    const offer = offers.find((o) => o.job_id === job.id)!;
    expect(offer).toBeDefined();
    expect(offer.area).toBe("Test area · Test block");
    expect(Object.keys(offer)).not.toContain("address");
    expect(JSON.stringify(offer)).not.toContain("999 Test Lane");
    expect(JSON.stringify(offer)).not.toContain("shutoff"); // the owner's note waits until accept

    // First to accept takes it: two pros at once, exactly one wins.
    const results = await Promise.all([
      pro.db.rpc("accept_offer", { p_job: job.id }),
      pro2.db.rpc("accept_offer", { p_job: job.id }),
    ]);
    expect(results.filter((r) => r.error === null)).toHaveLength(1);
    const winner = results[0].error === null ? pro : pro2;
    const loser = winner === pro ? pro2 : pro;

    // The winner sees the address now, but the lockbox code only after check-in.
    const before = (await rpc<Record<string, unknown>[]>(winner, "job_details_for_pro", { p_job: job.id }))[0];
    expect(before.address).toBe("999 Test Lane (placeholder)");
    expect(before.lockbox_code).toBeNull();
    expect(before.owner_note).toBe("Test note: shutoff is under the sink");

    // Photos go to private storage only after check-in, and only by the job's pro.
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQAY3Y2wAAAAAElFTkSuQmCC",
      "base64",
    );
    const upload = (who: Person, kind: string) =>
      who.db.storage
        .from("job-photos")
        .upload(`jobs/${job.id}/${kind}/${crypto.randomUUID()}.png`, tinyPng, { contentType: "image/png" });
    expect((await upload(winner, "before")).error).not.toBeNull(); // not checked in yet
    expect(await rpcError(loser, "job_details_for_pro", { p_job: job.id })).toMatch(/not your job/);
    expect(await rpcError(loser, "check_in", { p_job: job.id })).toMatch(/not your job/);

    // 4. Check in reveals the lockbox code.
    expect(await rpc<string>(winner, "check_in", { p_job: job.id })).toBe("0000 (test)");
    expect((await upload(winner, "before")).error).toBeNull();
    expect((await upload(loser, "before")).error).not.toBeNull();
    expect((await upload(owner, "after")).error).not.toBeNull();

    // Can't close without both photos; photos must be stored with this job.
    expect(await rpcError(winner, "close_job", { p_job: job.id })).toMatch(/before photo and an after photo/);
    expect(await rpcError(winner, "add_job_photo", { p_job: job.id, p_kind: "before", p_path: "jobs/other/x.jpg" })).toMatch(
      /not stored with this job/,
    );
    await rpc(winner, "add_job_photo", { p_job: job.id, p_kind: "before", p_path: `jobs/${job.id}/before.jpg` });
    expect(await rpcError(winner, "close_job", { p_job: job.id })).toMatch(/before photo and an after photo/);
    await rpc(winner, "add_job_photo", { p_job: job.id, p_kind: "after", p_path: `jobs/${job.id}/after.jpg` });

    // 5. Close: the owner's 48-hour review starts.
    const closed = await rpc<Job & { review_deadline: string }>(winner, "close_job", { p_job: job.id });
    expect(closed.status).toBe("in_review");
    const hours = (new Date(closed.review_deadline).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThan(48.1); // allows for a small clock difference with the database

    // Only the owner can approve.
    expect(await rpcError(winner, "approve_job", { p_job: job.id })).toMatch(/Only the owner/);
    expect(await rpcError(owner2, "approve_job", { p_job: job.id })).toMatch(/Only the owner/);

    // 6. Owner approves: the pro is paid and HBI keeps its fee.
    expect((await rpc<Job>(owner, "approve_job", { p_job: job.id })).status).toBe("approved");
    const rows = await expectLedgerBalanced(job.id);
    expect(rows).toEqual([
      { kind: "hold", amount_cents: 22000 },
      { kind: "pay_pro", amount_cents: 20000 },
      { kind: "hbi_fee", amount_cents: 2000 },
    ]);

    // The pro sees only what they were paid; the owner sees all three lines.
    const proView = await winner.db.from("ledger_entries").select("kind").eq("job_id", job.id);
    expect(proView.data!.map((r) => r.kind)).toEqual(["pay_pro"]);
    const ownerView = await owner.db.from("ledger_entries").select("kind").eq("job_id", job.id);
    expect(ownerView.data).toHaveLength(3);

    // 7. Every step is in the audit log (Admins only).
    const audit = await admin.db.from("audit_log").select("action").eq("job_id", job.id).order("id");
    expect(audit.data!.map((a) => a.action)).toEqual([
      "job.requested",
      "job.paid",
      "job.accepted",
      "job.checked_in",
      "job.photo_added",
      "job.photo_added",
      "job.closed",
      "job.pro_paid",
    ]);
    expect((await owner.db.from("audit_log").select("id").eq("job_id", job.id)).data).toEqual([]);
  });
});

describe("auto-approve limit", () => {
  test("a job at or under the limit is paid and opened without waiting", async () => {
    await rpc(owner, "set_auto_approve_limit", { p_cents: 25000 });
    try {
      const job = await rpc<Job & { auto_approved: boolean }>(owner, "request_repair", requestArgs());
      expect(job.status).toBe("open");
      expect(job.auto_approved).toBe(true);
      expect(await ledger(job.id)).toEqual([{ kind: "hold", amount_cents: 22000 }]);
      await rpc(owner, "cancel_job", { p_job: job.id, p_reason: "Test cleanup" });
    } finally {
      await rpc(owner, "set_auto_approve_limit", { p_cents: 7500 });
    }
  });

  test("the limit moves in $25 steps", async () => {
    expect(await rpcError(owner, "set_auto_approve_limit", { p_cents: 3000 })).toMatch(/\$25 steps/);
  });
});

describe("the 48-hour timer", () => {
  test("no answer by the deadline counts as approval", async () => {
    const job = await jobInReview();
    // Pretend the window has passed, then run the timer as the system does.
    await server.from("jobs").update({ review_deadline: new Date(Date.now() - 1000).toISOString() }).eq("id", job.id);
    expect(await rpcError(owner, "report_problem", { p_job: job.id, p_reason: "Too late" })).toMatch(/closed/);
    const { data: n, error } = await server.rpc("expire_reviews");
    expect(error).toBeNull();
    expect(n).toBeGreaterThanOrEqual(1);
    const { data } = await server.from("jobs").select("status, review_outcome").eq("id", job.id).single();
    expect(data).toEqual({ status: "approved", review_outcome: "timed_out" });
    await expectLedgerBalanced(job.id);
  });

  test("people can't run the timer themselves", async () => {
    expect(await rpcError(owner, "expire_reviews")).not.toBeNull();
    expect(await rpcError(admin, "expire_reviews")).not.toBeNull();
  });
});

describe("report a problem and HBI decides", () => {
  test("owner reports, money stays held, Operations refunds the owner", async () => {
    const job = await jobInReview();
    const disputed = await rpc<Job>(owner, "report_problem", {
      p_job: job.id,
      p_reason: "Still leaking",
      p_note: "Test run",
    });
    expect(disputed.status).toBe("disputed");
    expect(await ledger(job.id)).toEqual([{ kind: "hold", amount_cents: 22000 }]);

    // Owners and pros can't settle; a reason is required.
    expect(await rpcError(owner, "settle_dispute", { p_job: job.id, p_decision: "refund_owner", p_reason: "x" })).toMatch(
      /Only HBI/,
    );
    expect(await rpcError(pro, "settle_dispute", { p_job: job.id, p_decision: "pay_pro", p_reason: "x" })).toMatch(/Only HBI/);
    expect(await rpcError(ops, "settle_dispute", { p_job: job.id, p_decision: "refund_owner", p_reason: " " })).toMatch(
      /Write down why/,
    );

    const settled = await rpc<Job>(ops, "settle_dispute", {
      p_job: job.id,
      p_decision: "refund_owner",
      p_reason: "Test run: photos show the leak remains",
    });
    expect(settled.status).toBe("refunded");
    const rows = await expectLedgerBalanced(job.id);
    expect(rows.map((r) => r.kind)).toEqual(["hold", "refund_owner"]);
  });

  test("HBI holds payment during review, then pays the pro", async () => {
    const job = await jobInReview();
    expect((await rpc<Job>(admin, "hold_payment", { p_job: job.id, p_reason: "Test run: checking photos" })).status).toBe(
      "disputed",
    );
    expect(await rpcError(owner, "approve_job", { p_job: job.id })).toMatch(/not waiting/);
    const paid = await rpc<Job>(admin, "settle_dispute", { p_job: job.id, p_decision: "pay_pro", p_reason: "Test run: work is fine" });
    expect(paid.status).toBe("approved");
    const rows = await expectLedgerBalanced(job.id);
    expect(rows.map((r) => r.kind)).toEqual(["hold", "pay_pro", "hbi_fee"]);
  });
});

describe("owner cancellations (spec 4.1 item 6)", () => {
  test("before a pro accepts: free, full refund", async () => {
    const job = await rpc<Job>(owner, "request_repair", requestArgs());
    await rpc(owner, "pay_job", { p_job: job.id });
    expect((await rpc<Job>(owner, "cancel_job", { p_job: job.id, p_reason: "Test run" })).status).toBe("cancelled");
    expect(await expectLedgerBalanced(job.id)).toEqual([
      { kind: "hold", amount_cents: 22000 },
      { kind: "refund_owner", amount_cents: 22000 },
    ]);
  });

  test("after a pro accepts: the trip fee goes to the pro, the rest is refunded", async () => {
    await server.from("app_settings").update({ trip_fee_cents: 2500 }).eq("id", 1); // a test amount for this test only
    try {
      const job = await rpc<Job>(owner, "request_repair", requestArgs());
      await rpc(owner, "pay_job", { p_job: job.id });
      await rpc(pro, "accept_offer", { p_job: job.id });
      await rpc(owner, "cancel_job", { p_job: job.id, p_reason: "Test run" });
      expect(await expectLedgerBalanced(job.id)).toEqual([
        { kind: "hold", amount_cents: 22000 },
        { kind: "trip_fee_to_pro", amount_cents: 2500 },
        { kind: "refund_owner", amount_cents: 19500 },
      ]);
    } finally {
      await server.from("app_settings").update({ trip_fee_cents: 0 }).eq("id", 1);
    }
  });

  test("with the trip fee at its $0 default, the owner gets everything back", async () => {
    const job = await rpc<Job>(owner, "request_repair", requestArgs());
    await rpc(owner, "pay_job", { p_job: job.id });
    await rpc(pro, "accept_offer", { p_job: job.id });
    await rpc(owner, "cancel_job", { p_job: job.id, p_reason: "Test run" });
    expect(await expectLedgerBalanced(job.id)).toEqual([
      { kind: "hold", amount_cents: 22000 },
      { kind: "refund_owner", amount_cents: 22000 },
    ]);
  });
});

describe("who can see and do what", () => {
  test("only Admin and Operations get owner and pro names for the Control center", async () => {
    const names = await rpc<{ id: string; full_name: string }[]>(ops, "people_names_for_staff", { p_ids: [owner.id, pro.id] });
    expect(names.map((n) => n.id).sort()).toEqual([owner.id, pro.id].sort());
    for (const who of [owner, pro, tenant]) {
      expect(await rpcError(who, "people_names_for_staff", { p_ids: [owner2.id] })).toMatch(/Only HBI Admin or Operations/);
    }
  });

  test("other owners, tenants and unassigned pros can't see a job", async () => {
    const job = await rpc<Job>(owner, "request_repair", requestArgs());
    for (const person of [owner2, tenant, pro, pro2]) {
      expect((await person.db.from("jobs").select("id").eq("id", job.id)).data).toEqual([]);
    }
    // Operations sees it through team_jobs() (without HBI's fee), not the jobs table (Phase 6, Step A).
    expect((await ops.db.from("jobs").select("id").eq("id", job.id)).data).toEqual([]);
    const viaTeam = (await ops.db.rpc("team_jobs", { p_ids: [job.id] })).data as { id: string; fee_cents: number | null }[];
    expect(viaTeam.map((j) => [j.id, j.fee_cents])).toEqual([[job.id, null]]);
    expect(await rpcError(owner2, "pay_job", { p_job: job.id })).toMatch(/Only the owner/);
    expect(await rpcError(tenant, "list_open_offers")).toMatch(/Only pros/);
    await rpc(owner, "cancel_job", { p_job: job.id, p_reason: "Test cleanup" });
  });

  test("owners can't request work on someone else's property or use Premium on Standard", async () => {
    expect(await rpcError(owner2, "request_repair", requestArgs())).toMatch(/not yours/);
    expect(await rpcError(owner, "request_repair", requestArgs({ p_tier: "premium" }))).toMatch(/Premium plan/);
  });

  test("nobody signed in can write jobs, money or the log directly", async () => {
    const fake = {
      owner_id: owner.id,
      property_id: propertyId,
      issue: "leak",
      tier: "standard",
      route: "open_call",
      title: "Sneaky",
      pro_amount_cents: 1,
      fee_percent: 0,
      fee_cents: 0,
      total_cents: 1,
    };
    expect((await owner.db.from("jobs").insert(fake)).error).not.toBeNull();
    const anyJob = (await owner.db.from("jobs").select("id").limit(1)).data![0].id;
    expect(
      (await owner.db.from("ledger_entries").insert({ job_id: anyJob, kind: "refund_owner", amount_cents: 999, reason: "x" })).error,
    ).not.toBeNull();
    expect((await admin.db.from("audit_log").insert({ action: "fake" })).error).not.toBeNull();
    expect((await owner.db.from("app_settings").update({ repair_fee_percent: 0 }).eq("id", 1)).data).toBeNull();
    const settings = await server.from("app_settings").select("repair_fee_percent").single();
    expect(Number(settings.data!.repair_fee_percent)).toBe(10);
  });

  // Two locks: the secret key has no edit or delete permission on these tables,
  // and a database trigger refuses edits and deletes for everyone else too.
  const refused = /permission denied|never be edited or deleted/;
  test("ledger and audit rows can never be edited or deleted, even with the secret key", async () => {
    const row = (await server.from("ledger_entries").select("id").limit(1)).data![0];
    const upd = await server.from("ledger_entries").update({ amount_cents: 1 }).eq("id", row.id);
    expect(upd.error?.message).toMatch(refused);
    const del = await server.from("ledger_entries").delete().eq("id", row.id);
    expect(del.error?.message).toMatch(refused);
    const log = (await server.from("audit_log").select("id").limit(1)).data![0];
    expect((await server.from("audit_log").update({ action: "changed" }).eq("id", log.id)).error?.message).toMatch(refused);
    expect((await server.from("audit_log").delete().eq("id", log.id)).error?.message).toMatch(refused);
  });
});
