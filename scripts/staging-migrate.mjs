// Backup way to build the STAGING test database when the direct/pooler database
// address can't be reached. Sends each file in supabase/migrations/ over HTTPS
// using a Supabase access token. Safe to repeat (remembers what it already ran).
//   SUPABASE_ACCESS_TOKEN=sbp_... PROJECT_REF=<ref> node scripts/staging-migrate.mjs
import { readdirSync, readFileSync } from "node:fs";

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.PROJECT_REF;
if (!token || !ref) { console.error("Need SUPABASE_ACCESS_TOKEN and PROJECT_REF"); process.exit(1); }
if (ref === "qjghnaghauwlufhqrxrk") { console.error("Refusing: that is the REAL project."); process.exit(1); }

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

await sql("create schema if not exists staging_tools; create table if not exists staging_tools.applied (name text primary key);");
const done = new Set((await sql("select name from staging_tools.applied")).map((x) => x.name));
const dir = "supabase/migrations";
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) continue;
  process.stdout.write(`applying ${f} ... `);
  await sql(`${readFileSync(`${dir}/${f}`, "utf8")}\n;insert into staging_tools.applied(name) values ('${f}');`);
  console.log("ok");
}
console.log("All migrations applied.");
