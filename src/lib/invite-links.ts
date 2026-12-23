import "server-only";
import { headers } from "next/headers";

/** This app's web address, for invite links (APP_URL wins when set). */
export async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto =
    h.get("x-forwarded-proto") ??
    (host?.startsWith("localhost") ? "http" : "https");
  return (
    process.env.APP_URL ??
    (host ? `${proto}://${host}` : "http://localhost:3000")
  );
}

/** A single-use link that signs the person in and takes them to "Create your password". */
export function inviteLink(
  origin: string,
  tokenHash: string,
  type: "invite" | "magiclink",
) {
  return `${origin}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=${type}&next=/set-password`;
}
