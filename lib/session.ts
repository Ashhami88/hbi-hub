import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { findUserById } from "./users";

const COOKIE = "hbi_session";
const MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET missing (set it in .env)");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");

export async function createSession(userId: string) {
  const exp = Date.now() + MAX_AGE * 1000;
  const body = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${body}.${sign(body)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", path: "/", maxAge: MAX_AGE,
  });
}

export async function getSessionUser() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  const body = raw.slice(0, i), sig = raw.slice(i + 1);
  const good = sign(body);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  const [id, exp] = body.split(".");
  if (Number(exp) < Date.now()) return null;
  return findUserById(id) ?? null;
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}
