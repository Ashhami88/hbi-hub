/**
 * Creates the fake test accounts (made-up names, example.com emails) and two
 * sample properties. Safe to run again: it updates instead of duplicating.
 *
 *   npm run seed
 *
 * The test password is TEST_USER_PASSWORD in `.env.test.local` (never committed).
 */
import {
  adminClient,
  env,
  findUserIdByEmail,
  grantRole,
  type AppRole,
  type TeamRole,
} from "./lib.ts";

type TestUser = {
  email: string;
  fullName: string;
  role: AppRole;
  teamRole?: TeamRole;
};

export const testUsers: TestUser[] = [
  { email: "test.pro@example.com", fullName: "Pat Pro (test)", role: "pro" },
  {
    email: "test.owner@example.com",
    fullName: "Olivia Owner (test)",
    role: "owner",
  },
  {
    email: "test.tenant@example.com",
    fullName: "Terry Tenant (test)",
    role: "tenant",
  },
  {
    email: "test.agent@example.com",
    fullName: "Avery Agent (test)",
    role: "agent",
  },
  {
    email: "test.team@example.com",
    fullName: "Taylor Team (test)",
    role: "team",
    teamRole: "admin",
  },
  // A second owner, so the tests can prove owners never see each other's data.
  {
    email: "test.owner2@example.com",
    fullName: "Oscar Owner Two (test)",
    role: "owner",
  },
  // A second pro, so the tests can prove "first to accept takes it".
  {
    email: "test.pro2@example.com",
    fullName: "Paige Pro Two (test)",
    role: "pro",
  },
  // Owns "Automated test property", so test runs never clutter the sample owners' screens.
  {
    email: "test.autoowner@example.com",
    fullName: "Auto Test Owner (test)",
    role: "owner",
  },
  // Used only by the license-check tests, so test runs stay off Today's feed.
  {
    email: "test.autoagent@example.com",
    fullName: "Auto Test Agent (test)",
    role: "agent",
  },
  // An Operations team member (runs jobs and disputes, no money screens).
  {
    email: "test.ops@example.com",
    fullName: "Olive Ops (test)",
    role: "team",
    teamRole: "operations",
  },
  // Leasing and Bookkeeper team members, so the tests can prove each role sees only its part.
  {
    email: "test.leasing@example.com",
    fullName: "Lee Leasing (test)",
    role: "team",
    teamRole: "leasing",
  },
  {
    email: "test.books@example.com",
    fullName: "Bea Books (test)",
    role: "team",
    teamRole: "bookkeeper",
  },
  // A second tenant (Sample Property B1), so the tests can prove tenants never see each other's data.
  {
    email: "test.tenant2@example.com",
    fullName: "Tara Tenant Two (test)",
    role: "tenant",
  },
  // Lives at "Automated test property", so test reports never clutter the sample screens.
  {
    email: "test.autotenant@example.com",
    fullName: "Auto Test Tenant (test)",
    role: "tenant",
  },
];

// Where each fake tenant lives. SAMPLE rent only. "since" is the move-in
// record date; a tenant sees repair history on their unit from then on.
const sampleResidents = [
  {
    email: "test.tenant@example.com",
    property: "Sample Property A1",
    unit: "Unit 1",
    rentCents: 130000,
    dueDay: 1,
    since: "2026-12-01T00:00:00Z",
    setupDone: true,
  },
  {
    email: "test.tenant2@example.com",
    property: "Sample Property B1",
    unit: "Unit 1",
    rentCents: 145000,
    dueDay: 1,
    since: "2026-12-01T00:00:00Z",
    setupDone: true,
  },
  {
    email: "test.autotenant@example.com",
    property: "Automated test property",
    unit: "Unit T",
    rentCents: 100000,
    dueDay: 5,
    since: "2026-12-01T00:00:00Z",
    setupDone: false,
  },
];

// Sample updates from HBI (spec 3.4). They can never be edited once sent, so
// the seed only adds the ones that are missing (matched by title).
const sampleUpdates: {
  kind: "announcement" | "notice" | "form";
  title: string;
  body: string;
  audience: "everyone" | "property" | "unit";
  property?: string;
  unit?: string;
}[] = [
  {
    kind: "announcement",
    audience: "everyone",
    title: "Holiday office hours (sample)",
    body: "The HBI office is closed Dec 24 and 25. For emergencies, use Call HBI on your Home screen. Fire or gas: call 911 first.",
  },
  {
    kind: "notice",
    audience: "property",
    property: "Sample Property A1",
    title: "Scheduled visit: smoke detector check (sample)",
    body: "A pro will test the smoke detectors in every unit next Tuesday between 10 AM and 2 PM. This is your 24-hour notice. You don't need to be home.",
  },
  {
    kind: "form",
    audience: "unit",
    property: "Sample Property A1",
    unit: "Unit 1",
    title: "Pet addendum (sample)",
    body: "SAMPLE FORM, NOT A REAL AGREEMENT.\n\nThis sample addendum adds one pet to the lease for this unit. The tenant agrees to keep the pet under control, clean up after it, and pay for any damage it causes beyond normal wear.\n\nThe real wording comes from HBI's attorney before launch.",
  },
  {
    kind: "notice",
    audience: "property",
    property: "Sample Property B1",
    title: "Water shut-off (sample, B1 only)",
    body: "Water will be off for two hours on Thursday morning for a pipe repair. This notice is only for Sample Property B1.",
  },
];

// Owner plans and pro trades (spec 3.3, 3.2).
const ownerPlans: Record<string, "standard" | "premium"> = {
  "test.owner@example.com": "standard",
  "test.autoowner@example.com": "standard",
  "test.owner2@example.com": "premium",
};
const proTrades: Record<string, string[]> = {
  "test.pro@example.com": ["Plumbing", "Handyman"],
  "test.pro2@example.com": ["Electrical", "Handyman"],
};

// What a pro earns on an Open call, per issue. SAMPLE prices only.
const samplePrices: { issue: string; pro_amount_cents: number }[] = [
  { issue: "leak", pro_amount_cents: 14500 },
  { issue: "no_heat", pro_amount_cents: 17500 },
  { issue: "lock", pro_amount_cents: 8500 },
  { issue: "appliance", pro_amount_cents: 12000 },
  { issue: "electrical", pro_amount_cents: 15000 },
  { issue: "other", pro_amount_cents: 9500 },
];

// Placeholder places only: no real addresses (CLAUDE.md). Map spots are rough
// SAMPLE points in Baltimore (rounded, not any real building) for the Today map.
const sampleProperties = [
  {
    ownerEmail: "test.owner@example.com",
    name: "Sample Property A1",
    area: "Sample area North · Sample block 1",
    address: "100 Sample Street (placeholder)",
    mapLat: 39.33,
    mapLng: -76.62,
    units: ["Unit 1", "Unit 2"],
  },
  {
    ownerEmail: "test.owner2@example.com",
    name: "Sample Property B1",
    area: "Sample area South · Sample block 2",
    address: "200 Sample Avenue (placeholder)",
    mapLat: 39.27,
    mapLng: -76.6,
    units: ["Unit 1"],
  },
  // The automated tests make their jobs here, so the sample owners' screens stay tidy.
  {
    ownerEmail: "test.autoowner@example.com",
    name: "Automated test property",
    area: "Test area · Test block",
    address: "999 Test Lane (placeholder)",
    mapLat: 39.3,
    mapLng: -76.58,
    units: ["Unit T"],
  },
];

async function main() {
  const admin = adminClient();
  const password = env("TEST_USER_PASSWORD");
  const ids = new Map<string, string>();

  for (const u of testUsers) {
    let id = await findUserIdByEmail(admin, u.email);
    if (id) {
      const { error } = await admin.auth.admin.updateUserById(id, {
        password,
        user_metadata: { full_name: u.fullName },
      });
      if (error) throw error;
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: u.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: u.fullName },
      });
      if (error) throw error;
      id = data.user.id;
    }
    const p = await admin
      .from("profiles")
      .update({ full_name: u.fullName })
      .eq("id", id);
    if (p.error) throw p.error;
    await grantRole(admin, id, u.role, u.teamRole);
    ids.set(u.email, id);
    console.log(`✓ ${u.fullName.padEnd(24)} ${u.email}`);
  }

  // One-time move: the automated test property used to belong to test.owner.
  // Its test jobs move with it (fake data only; the ledger and log keep their history).
  {
    const autoOwner = ids.get("test.autoowner@example.com")!;
    const old = await admin
      .from("properties")
      .select("id")
      .eq("name", "Automated test property")
      .neq("owner_id", autoOwner);
    if (old.error) throw old.error;
    for (const p of old.data ?? []) {
      const mv = await admin
        .from("properties")
        .update({ owner_id: autoOwner })
        .eq("id", p.id);
      if (mv.error) throw mv.error;
      const jobs = await admin
        .from("jobs")
        .update({ owner_id: autoOwner })
        .eq("property_id", p.id);
      if (jobs.error) throw jobs.error;
      console.log(
        "✓ Moved the automated test property and its test jobs to the auto test owner",
      );
    }
  }

  for (const prop of sampleProperties) {
    const ownerId = ids.get(prop.ownerEmail)!;
    const existing = await admin
      .from("properties")
      .select("id")
      .eq("owner_id", ownerId)
      .eq("name", prop.name)
      .maybeSingle();
    if (existing.error) throw existing.error;
    let propertyId = existing.data?.id as string | undefined;
    if (!propertyId) {
      const ins = await admin
        .from("properties")
        .insert({ owner_id: ownerId, name: prop.name })
        .select("id")
        .single();
      if (ins.error) throw ins.error;
      propertyId = ins.data.id as string;
    }
    const upd = await admin
      .from("properties")
      .update({
        area: prop.area,
        address: prop.address,
        map_lat: prop.mapLat,
        map_lng: prop.mapLng,
      })
      .eq("id", propertyId);
    if (upd.error) throw upd.error;

    for (const label of prop.units) {
      const unit = await admin
        .from("units")
        .upsert(
          { property_id: propertyId, label },
          { onConflict: "property_id,label" },
        )
        .select("id")
        .single();
      if (unit.error) throw unit.error;
      const access = await admin.from("unit_access").upsert({
        unit_id: unit.data.id,
        lockbox_code: "0000 (test)",
        entry_note: "Sample entry note: tenant was given 24-hour notice.",
      });
      if (access.error) throw access.error;
    }
    console.log(
      `✓ ${prop.name} with ${prop.units.length} unit(s) (owned by ${prop.ownerEmail})`,
    );
  }

  for (const [email, plan] of Object.entries(ownerPlans)) {
    const r = await admin
      .from("owner_profiles")
      .upsert({ user_id: ids.get(email)!, plan }, { onConflict: "user_id" });
    if (r.error) throw r.error;
  }
  for (const [email, trades] of Object.entries(proTrades)) {
    const r = await admin
      .from("pro_profiles")
      .upsert(
        { user_id: ids.get(email)!, trades, area: "Sample area" },
        { onConflict: "user_id" },
      );
    if (r.error) throw r.error;
  }
  // The test agents' (fake) licenses are marked checked so they can pick blocks.
  for (const [email, license] of [
    ["test.agent@example.com", "SAMPLE-000000"],
    ["test.autoagent@example.com", "SAMPLE-999999"],
  ]) {
    const r = await admin.from("agent_profiles").upsert(
      {
        user_id: ids.get(email)!,
        license_number: license,
        license_checked_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (r.error) throw r.error;
  }
  const prices = await admin
    .from("repair_prices")
    .upsert(samplePrices, { onConflict: "issue" });
  if (prices.error) throw prices.error;
  console.log("✓ Owner plans, pro trades and SAMPLE repair prices");

  // Tenants and where they live.
  const unitIds = new Map<string, string>(); // "Property|Unit" -> unit id
  const propertyIds = new Map<string, string>();
  {
    const props = await admin
      .from("properties")
      .select("id, name, units(id, label)");
    if (props.error) throw props.error;
    for (const p of props.data ?? []) {
      propertyIds.set(p.name as string, p.id as string);
      for (const u of (p.units ?? []) as { id: string; label: string }[])
        unitIds.set(`${p.name}|${u.label}`, u.id);
    }
  }
  for (const r of sampleResidents) {
    const userId = ids.get(r.email)!;
    const user = testUsers.find((u) => u.email === r.email)!;
    const unitId = unitIds.get(`${r.property}|${r.unit}`);
    if (!unitId) throw new Error(`No unit ${r.unit} at ${r.property}`);
    const row = {
      unit_id: unitId,
      user_id: userId,
      full_name: user.fullName,
      email: r.email,
      monthly_rent_cents: r.rentCents,
      due_day: r.dueDay,
      created_at: r.since,
      signed_up_at: r.since,
      details_confirmed_at: r.setupDone ? r.since : null,
      notices_set_at: r.setupDone ? r.since : null,
      emergency_seen_at: r.setupDone ? r.since : null,
      setup_done_at: r.setupDone ? r.since : null,
    };
    const existing = await admin
      .from("residents")
      .select("id")
      .eq("user_id", userId)
      .is("moved_out_at", null)
      .maybeSingle();
    if (existing.error) throw existing.error;
    const res = existing.data
      ? await admin
          .from("residents")
          .update({
            unit_id: unitId,
            full_name: user.fullName,
            monthly_rent_cents: r.rentCents,
            due_day: r.dueDay,
          })
          .eq("id", existing.data.id)
      : await admin.from("residents").insert(row);
    if (res.error) throw res.error;
  }
  console.log(`✓ ${sampleResidents.length} fake tenants placed in units`);

  const have = await admin.from("updates").select("title");
  if (have.error) throw have.error;
  const titles = new Set((have.data ?? []).map((u) => u.title as string));
  let added = 0;
  for (const u of sampleUpdates) {
    if (titles.has(u.title)) continue;
    const ins = await admin.from("updates").insert({
      kind: u.kind,
      title: u.title,
      body: u.body,
      audience: u.audience,
      property_id: u.property ? propertyIds.get(u.property) : null,
      unit_id: u.unit ? unitIds.get(`${u.property}|${u.unit}`) : null,
      created_by: ids.get("test.team@example.com"),
    });
    if (ins.error) throw ins.error;
    added++;
  }
  console.log(`✓ Sample announcements, notices and forms (${added} new)`);
  console.log(
    "\nDone. Sign in with any test email and TEST_USER_PASSWORD from .env.test.local.",
  );
}

main().catch((e) => {
  console.error("Seed failed:", e.message ?? e);
  process.exit(1);
});
