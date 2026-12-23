/**
 * Sends the database tables and access rules in supabase/migrations/ to the
 * Supabase project in `.env.local`. Safe to repeat: already-applied steps are
 * skipped. The password is passed straight to the Supabase tool, never printed.
 *
 *   npm run db:push
 */
import { spawnSync } from "node:child_process";
import { env } from "./lib.ts";

const url = new URL(env("NEXT_PUBLIC_SUPABASE_URL"));
const ref = url.hostname.split(".")[0];
const password = encodeURIComponent(env("SUPABASE_DB_PASSWORD"));
// Optional override if the default address can't be reached from this network.
const host = process.env.SUPABASE_DB_HOST;

const dbUrl = host
  ? `postgresql://postgres.${ref}:${password}@${host}:5432/postgres`
  : `postgresql://postgres:${password}@db.${ref}.supabase.co:5432/postgres`;

const result = spawnSync("npx", ["supabase", "db", "push", "--db-url", dbUrl, "--yes"], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
