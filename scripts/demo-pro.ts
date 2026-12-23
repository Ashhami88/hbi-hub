/**
 * Development helper until the pro screens exist (Phase 2 Step C): signs in as
 * the test pro and does the pro's part of every open job, so the owner's
 * review screens can be tried. Fake data only; it uses the same database
 * actions the app will, with the pro's own sign-in (no special access).
 *
 *   npm run demo:pro
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { env } from "./lib.ts";

// A tiny plain image, made here so no file is needed.
function plainPng(rgb: [number, number, number]): Uint8Array {
  // 1x1 PNG of one color.
  const zlib = process.getBuiltinModule("node:zlib");
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.from([0, ...rgb]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signIn = await db.auth.signInWithPassword({ email: "test.pro@example.com", password: env("TEST_USER_PASSWORD") });
  if (signIn.error) throw signIn.error;

  const offers = await db.rpc("list_open_offers");
  if (offers.error) throw offers.error;
  const mine = (offers.data as { job_id: string; title: string; area: string }[]).filter((o) => o.area !== "Test area · Test block");
  if (mine.length === 0) {
    console.log("No open (paid) jobs for the pro right now. Pay for a request as the owner first.");
    return;
  }
  const photoFile = process.argv[2] ? readFileSync(process.argv[2]) : null;
  for (const o of mine) {
    const step = async (fn: string, args: Record<string, unknown>) => {
      const r = await db.rpc(fn, args);
      if (r.error) throw new Error(`${fn}: ${r.error.message}`);
    };
    await step("accept_offer", { p_job: o.job_id });
    await step("check_in", { p_job: o.job_id });
    for (const [kind, color] of [
      ["before", [150, 100, 60]],
      ["after", [60, 150, 100]],
    ] as const) {
      const path = `jobs/${o.job_id}/${kind}/${crypto.randomUUID()}.png`;
      const up = await db.storage
        .from("job-photos")
        .upload(path, photoFile ?? plainPng([...color]), { contentType: "image/png" });
      if (up.error) throw new Error(`upload ${kind}: ${up.error.message}`);
      await step("add_job_photo", { p_job: o.job_id, p_kind: kind, p_path: path });
    }
    await step("close_job", { p_job: o.job_id });
    console.log(`✓ Test pro did "${o.title}": accepted, checked in, before and after photos, closed`);
  }
}

main().catch((e) => {
  console.error("demo:pro failed:", e.message ?? e);
  process.exit(1);
});
