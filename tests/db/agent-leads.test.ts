/** Agent renter leads: licensed agents only, and an agent sees only their own. Test leads are deleted afterwards. */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const password = process.env.TEST_USER_PASSWORD!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const secret = createClient(url, process.env.SUPABASE_SECRET_KEY!, noSession);

type Person = { db: SupabaseClient; id: string };
async function signedInAs(email: string): Promise<Person> {
  const db = createClient(url, key, noSession);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Run npm run seed.`);
  return { db, id: data.user.id };
}

let agent: Person, other: Person, owner: Person, leasing: Person;
let wasChecked: string | null = null;
const made: string[] = [];
const add = (p: Person, name: string) =>
  p.db.rpc("add_agent_lead", { p_name: name, p_contact: "", p_bedrooms: "2 BR", p_budget_min_cents: 150000, p_budget_max_cents: 190000, p_interested_in: "", p_note: "", p_test: true });

beforeAll(async () => {
  [agent, other, owner, leasing] = await Promise.all([
    signedInAs("test.agent@example.com"),
    signedInAs("test.autoagent@example.com"),
    signedInAs("test.owner@example.com"),
    signedInAs("test.leasing@example.com"),
  ]);
  const { data } = await secret.from("agent_profiles").select("license_checked_at").eq("user_id", agent.id).single();
  wasChecked = data?.license_checked_at ?? null;
});

afterAll(async () => {
  if (made.length) await secret.from("agent_leads").delete().in("id", made);
  await secret.from("agent_profiles").update({ license_checked_at: wasChecked }).eq("user_id", agent.id);
});

describe("agent leads", () => {
  test("only a licensed, checked agent can add; an owner cannot", async () => {
    await secret.from("agent_profiles").update({ license_checked_at: null }).eq("user_id", agent.id);
    expect((await add(agent, "TEST Unchecked")).error?.message).toMatch(/still checking your license/i);
    expect((await add(owner, "TEST Owner")).error?.message).toMatch(/only licensed showing agents/i);
    await secret.from("agent_profiles").update({ license_checked_at: new Date().toISOString() }).eq("user_id", agent.id);
    const r = await add(agent, "TEST Morgan");
    expect(r.error).toBeNull();
    made.push(r.data as string);
  });

  test("an agent sees only their own leads; showings staff see them; others see none", async () => {
    const id = made[0];
    expect((await agent.db.from("agent_leads").select("id").eq("id", id)).data).toHaveLength(1);
    expect((await other.db.from("agent_leads").select("id").eq("id", id)).data).toHaveLength(0);
    expect((await owner.db.from("agent_leads").select("id").eq("id", id)).data).toHaveLength(0);
    expect((await leasing.db.from("agent_leads").select("id").eq("id", id)).data).toHaveLength(1);
  });

  test("only the owner of a lead can change it; no direct writes", async () => {
    const id = made[0];
    expect((await agent.db.rpc("update_agent_lead", { p_id: id, p_status: "contacted", p_nurture: null, p_note: null })).error).toBeNull();
    expect((await secret.from("agent_leads").select("status").eq("id", id).single()).data?.status).toBe("contacted");
    expect((await other.db.rpc("update_agent_lead", { p_id: id, p_status: "new", p_nurture: null, p_note: null })).error).not.toBeNull();
    expect((await agent.db.from("agent_leads").update({ name: "x" }).eq("id", id)).error).not.toBeNull();
    expect((await agent.db.from("agent_leads").insert({ agent_id: agent.id, name: "x" })).error).not.toBeNull();
  });
});
