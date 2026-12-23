/**
 * Hemlane leads (docs/plans/lead-alerts.md). Only Team Admin and Team
 * Leasing can see or change leads. Test leads use "test:" email ids and are
 * removed afterwards. Fake data only.
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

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

let admin: Person, leasing: Person, others: Person[];
const run = `test:${Date.now()}`;
const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
async function newLead(minutesAgo: number, tag: string) {
  const { data, error } = await secret.rpc("record_inbound_lead", {
    p_message_id: `${run}:${tag}`,
    p_subject: "Automated test lead",
    // A different renter each time, so these leads are not combined.
    p_renter_name: `Test Renter ${tag}`,
    p_renter_phone: null,
    p_renter_email: `${run.replace(":", ".")}.${tag}@example.com`,
    p_listing: "Automated test property",
    p_message: "Automated test",
    p_received_at: ago(minutesAgo),
  });
  expect(error).toBeNull();
  return data as string;
}
const stageOf = async (p: Person, id: string) =>
  ((await p.db.rpc("leads_for_team")).data as { id: string; stage: string; overdue: boolean }[]).find(
    (l) => l.id === id,
  );

beforeAll(async () => {
  const [a, l, ops, books, agent, owner, tenant, pro] = await Promise.all([
    signedInAs("test.team@example.com"),
    signedInAs("test.leasing@example.com"),
    signedInAs("test.ops@example.com"),
    signedInAs("test.books@example.com"),
    signedInAs("test.agent@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.tenant@example.com"),
    signedInAs("test.pro@example.com"),
  ]);
  admin = a;
  leasing = l;
  others = [ops, books, agent, owner, tenant, pro];
}, 30_000);

afterAll(async () => {
  await secret.from("leads").delete().like("message_id", `${run}:%`);
});

describe("who can see leads", () => {
  test("Admin and Leasing see them; every other role is refused", async () => {
    const id = await newLead(5, "see");
    expect(await stageOf(admin, id)).toBeTruthy();
    expect(await stageOf(leasing, id)).toBeTruthy();
    for (const p of others) {
      expect((await p.db.rpc("leads_for_team")).error?.message).toMatch(/only hbi admin or leasing/i);
      expect((await p.db.rpc("lead_alert_count")).data).toBe(0);
      expect((await p.db.rpc("claim_lead", { p_lead: id })).error?.message).toMatch(/only hbi admin or leasing/i);
      expect((await p.db.rpc("mark_lead_showing_booked", { p_lead: id })).error).toBeTruthy();
      expect((await p.db.rpc("close_lead", { p_lead: id, p_outcome: "closed" })).error).toBeTruthy();
      expect((await p.db.from("leads").select("id")).data ?? []).toHaveLength(0);
    }
  });

  test("nobody signed in can save a lead or read the table directly", async () => {
    const anon = createClient(url, publishableKey, noSession);
    expect(
      (await anon.rpc("record_inbound_lead", {
        p_message_id: `${run}:anon`, p_subject: "x", p_renter_name: null, p_renter_phone: null,
        p_renter_email: null, p_listing: null, p_message: "x", p_received_at: null,
      })).error,
    ).toBeTruthy();
    expect((await leasing.db.rpc("record_inbound_lead", {
      p_message_id: `${run}:staff`, p_subject: "x", p_renter_name: null, p_renter_phone: null,
      p_renter_email: null, p_listing: null, p_message: "x", p_received_at: null,
    })).error).toBeTruthy();
    expect((await leasing.db.from("leads").select("id")).data ?? []).toHaveLength(0);
  });
});

describe("how a lead moves", () => {
  test("the same email twice is saved once", async () => {
    expect(await newLead(5, "twice")).toBe(await newLead(5, "twice"));
  });

  test("nurtured for 1 hour, then needs a person, then late after 15 minutes", async () => {
    expect((await stageOf(leasing, await newLead(10, "fresh")))?.stage).toBe("nurturing");
    const due = await stageOf(leasing, await newLead(65, "due"));
    expect(due).toMatchObject({ stage: "needs_person", overdue: false });
    expect(await stageOf(leasing, await newLead(80, "late"))).toMatchObject({ stage: "needs_person", overdue: true });
  });

  test("one person claims; only they can mark how the call went", async () => {
    const id = await newLead(70, "claim");
    expect((await leasing.db.rpc("claim_lead", { p_lead: id })).error).toBeNull();
    expect((await admin.db.rpc("claim_lead", { p_lead: id })).error?.message).toMatch(/already claimed/i);
    expect((await admin.db.rpc("close_lead", { p_lead: id, p_outcome: "no_answer" })).error?.message).toMatch(
      /only the person who claimed/i,
    );
    expect((await leasing.db.rpc("close_lead", { p_lead: id, p_outcome: "nonsense" })).error).toBeTruthy();
    expect((await leasing.db.rpc("close_lead", { p_lead: id, p_outcome: "no_answer" })).error).toBeNull();
    expect((await stageOf(admin, id))?.stage).toBe("closed");
  });

  test("a showing booked takes it off the alert list", async () => {
    const id = await newLead(70, "showing");
    const before = (await admin.db.rpc("lead_alert_count")).data as number;
    expect((await admin.db.rpc("mark_lead_showing_booked", { p_lead: id })).error).toBeNull();
    expect((await admin.db.rpc("lead_alert_count")).data).toBe(before - 1);
    expect((await stageOf(admin, id))?.stage).toBe("showing_booked");
  });
});

describe("one lead per renter", () => {
  type Row = { id: string; renter_phone: string | null; renter_email: string | null; message: string; stage: string };
  const listing = `Test property ${run}`;
  let n = 0;
  const mail = async (name: string, message: string, minutesAgo: number, contact?: string) => {
    const { data, error } = await secret.rpc("record_inbound_lead", {
      p_message_id: `${run}:mail${n++}`, p_subject: "Automated test lead", p_renter_name: name,
      p_renter_phone: contact ? (contact.startsWith("sam") ? "(410) 555-0123" : "(410) 555-0124") : null, p_renter_email: contact ?? null,
      p_listing: listing, p_message: message, p_received_at: ago(minutesAgo),
    });
    expect(error).toBeNull();
    return data as string;
  };
  const row = async (id: string) =>
    ((await admin.db.rpc("leads_for_team")).data as Row[]).find((l) => l.id === id)!;

  test("message first, then the inquiry: one lead, same words shown once", async () => {
    const a = await mail("Sam Example", "Can I tour?", 20);
    expect(await mail("sam example", "Can I tour?", 19, "sam@example.com")).toBe(a);
    expect(await row(a)).toMatchObject({ renter_email: "sam@example.com", message: "Can I tour?" });
  });

  test("a later message joins the claimed lead; after it is closed a new lead starts", async () => {
    const a = await mail("Alex Example", "Is it open?", 90, "alex@example.com");
    expect((await leasing.db.rpc("claim_lead", { p_lead: a })).error).toBeNull();
    expect(await mail("Alex Example", "Any update?", 5)).toBe(a);
    const joined = await row(a);
    expect(joined.stage).toBe("claimed");
    expect(joined.message).toContain("Is it open?");
    expect(joined.message).toContain("Any update?");
    expect((await leasing.db.rpc("close_lead", { p_lead: a, p_outcome: "no_answer" })).error).toBeNull();
    const b = await mail("Alex Example", "Hello again", 1);
    expect(b).not.toBe(a);
    expect(await row(b)).toMatchObject({ renter_email: "alex@example.com", stage: "nurturing" });
  });

  test("two renters with the same name but different contacts stay apart", async () => {
    const post = (id: string, email: string, phone: string) =>
      secret.rpc("record_inbound_lead", {
        p_message_id: `${run}:${id}`, p_subject: "x", p_renter_name: "Jo Example", p_renter_phone: phone,
        p_renter_email: email, p_listing: listing, p_message: "Hi", p_received_at: ago(3),
      });
    const one = await post("jo1", "jo1@example.com", "4105550131");
    const two = await post("jo2", "jo2@example.com", "4105550132");
    expect(one.error ?? two.error).toBeNull();
    expect(one.data).not.toBe(two.data);
  });

  test("nobody signed in can read the saved emails", async () => {
    expect((await admin.db.from("lead_emails").select("message_id")).data ?? []).toHaveLength(0);
  });
});

describe("the receiving address", () => {
  test("Hemlane's two emails go in and come out as one lead; other emails are ignored", async () => {
    const key = "fake-secret-only-for-this-test-123";
    vi.stubEnv("LEAD_INBOUND_SECRET", key);
    vi.stubEnv("LEAD_ALLOWED_SENDERS", "hemlane.com");
    const { POST } = await import("../../src/app/api/leads/inbound/route");
    const place = `Route test ${run}`;
    const send = async (id: string, Subject: string, HtmlBody: string, auth = `Basic ${Buffer.from(`hbi:${key}`).toString("base64")}`) => {
      const res = await POST(new Request("http://localhost/api/leads/inbound", {
        method: "POST", headers: { authorization: auth },
        // CloudMailin's shape and its Basic sign-in.
        body: JSON.stringify({
          headers: { from: "donotreply@hemlane.com", subject: Subject, message_id: `${run}:${id}` },
          envelope: { from: "inbox@example.com" }, plain: "", html: HtmlBody,
        }),
      }));
      return { status: res.status, ...(await res.json()) } as { status: number; saved?: boolean; id?: string };
    };
    const first = await send("r1", `Rental Message from ${place}`,
      `<p>Kim Example sent a message about ${place}:<br/></p><blockquote>Is it open?</blockquote><a>View and Respond →</a>`);
    const second = await send("r2", `New inquiry for ${place}`,
      `<div><label><b>Name</b></label> Kim Example </div><div><label><b>Phone</b></label> 4105550177 </div><div><label><b>Email</b></label> kim@example.com </div><div><label><b>Comments</b></label> Is it open? </div><a>Respond to Kim Example</a>`);
    expect(first).toMatchObject({ status: 200, saved: true });
    expect(second.id).toBe(first.id);
    expect(await send("r3", "Property Listings Update", "<p>Daily</p>")).toMatchObject({ status: 200, saved: false });
    expect((await send("r4", `New inquiry for ${place}`, "<p>x</p>", "Bearer wrong")).status).toBe(401);
    const { data } = await secret.from("leads").select("renter_name, renter_phone, message").eq("listing", place);
    expect(data).toEqual([{ renter_name: "Kim Example", renter_phone: "4105550177", message: "Is it open?" }]);
    vi.unstubAllEnvs();
  });
});
